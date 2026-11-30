package com.lokafusion.android

import android.content.ContentResolver
import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.CancellationException
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Background copy / move engine for the Storage Access Framework project folder.
 *
 * Safety model:
 *  - Copy never touches the source.
 *  - Move ("Cut") is always Copy -> Verify -> Delete. moveDocument() is never used.
 *  - The source is deleted only after every copied file was read back from the destination
 *    and matched by size and SHA-256, and only if the source did not change in the meantime.
 *  - On failure or cancellation the source is left untouched and only documents created by
 *    this job are removed (and never a folder that contains something this job did not create).
 *  - Existing items are never replaced or merged: name conflicts get " (2)", " (3)", ...
 */
class FileTransferManager(private val resolver: ContentResolver) {

    private companion object {
        const val BUFFER_SIZE = 64 * 1024
        const val DIR_MIME = DocumentsContract.Document.MIME_TYPE_DIR
    }

    private class Entry(
        val documentId: String,
        val uri: Uri,
        val name: String,
        val mimeType: String,
        val isDirectory: Boolean,
        val size: Long,
        val lastModified: Long
    )

    private class SourceNode(val entry: Entry, val path: String) {
        val children = mutableListOf<SourceNode>()
    }

    private class CopiedNode(val source: SourceNode, val dest: Entry) {
        val children = mutableListOf<CopiedNode>()
        var bytes: Long = 0L
        var sha256: ByteArray? = null
    }

    private class Item(
        val sourcePath: String,
        val tree: SourceNode?,
        val presetStatus: String?,
        val presetMessage: String
    )

    private class Job(val id: String, val operation: String) {
        val cancelRequested = AtomicBoolean(false)
        @Volatile var state = "scanning"
        @Volatile var phase = "scanning"
        @Volatile var currentName = ""
        @Volatile var totalBytes = 0L
        @Volatile var copiedBytes = 0L
        @Volatile var verifiedBytes = 0L
        @Volatile var totalFiles = 0
        @Volatile var doneFiles = 0
        @Volatile var message = ""
        val results = CopyOnWriteArrayList<JSONObject>()

        fun isFinished(): Boolean = state == "done" || state == "cancelled" || state == "failed"

        fun progress(): Double {
            if (state == "done") return 1.0
            val total = totalBytes
            if (total <= 0L) return 0.0
            val value = (copiedBytes + verifiedBytes).toDouble() / (2.0 * total.toDouble())
            return if (value.isNaN()) 0.0 else value.coerceIn(0.0, 1.0)
        }
    }

    private val executor: ExecutorService = Executors.newSingleThreadExecutor { runnable ->
        Thread(runnable, "loka-file-transfer").apply { isDaemon = true }
    }

    @Volatile
    private var latestJob: Job? = null

    // ------------------------------------------------------------------ public API

    @Synchronized
    fun start(
        treeUri: Uri,
        operation: String,
        sourcePaths: List<String>,
        destinationPath: String,
        onPathMoved: (String, String) -> Unit
    ): JSONObject {
        if (operation != "copy" && operation != "move") {
            throw IllegalArgumentException("Unsupported transfer operation")
        }
        val running = latestJob
        if (running != null && !running.isFinished()) {
            throw IllegalStateException("Another file transfer is already running")
        }
        val destinationSegments = segments(destinationPath)
        val sources = normalizeSources(sourcePaths)
        if (sources.isEmpty()) throw IllegalArgumentException("Select at least one file or folder")

        val job = Job(UUID.randomUUID().toString(), operation)
        latestJob = job
        executor.execute { runJob(job, treeUri, sources, destinationSegments, onPathMoved) }
        return status(job)
    }

    fun status(jobId: String): JSONObject {
        val job = latestJob
        if (job == null || job.id != jobId) throw IllegalStateException("Transfer not found")
        return status(job)
    }

    fun cancel(jobId: String): JSONObject {
        val job = latestJob
        if (job == null || job.id != jobId) throw IllegalStateException("Transfer not found")
        job.cancelRequested.set(true)
        return status(job)
    }

    /** Status of the running transfer, or {"active": false}. Lets a recreated UI re-attach. */
    fun active(): JSONObject {
        val job = latestJob
        if (job == null || job.isFinished()) {
            return JSONObject().put("success", true).put("active", false)
        }
        return status(job)
    }

    // ------------------------------------------------------------------ job pipeline

    private fun runJob(
        job: Job,
        tree: Uri,
        sourcePaths: List<String>,
        destinationSegments: List<String>,
        onPathMoved: (String, String) -> Unit
    ) {
        try {
            val destinationPath = destinationSegments.joinToString("/")
            val destination = resolve(tree, destinationSegments)
            if (!destination.isDirectory) {
                throw IllegalArgumentException("The destination is not a folder")
            }
            val destinationNames = queryChildren(tree, destination)
                .map { it.name.lowercase() }
                .toMutableSet()

            job.phase = "scanning"
            val items = mutableListOf<Item>()
            for (sourcePath in sourcePaths) {
                checkCancelled(job)
                items.add(prepareItem(job, tree, sourcePath, destinationPath))
            }

            job.state = "running"
            for (item in items) {
                if (job.cancelRequested.get()) {
                    job.results.add(itemResult(item.sourcePath, "cancelled", "Cancelled before it started"))
                    continue
                }
                if (item.presetStatus != null || item.tree == null) {
                    job.results.add(
                        itemResult(item.sourcePath, item.presetStatus ?: "failed", item.presetMessage)
                    )
                    continue
                }
                processItem(job, tree, destination, destinationPath, destinationNames, item, onPathMoved)
            }
            job.currentName = ""
            job.state = if (job.cancelRequested.get()) "cancelled" else "done"
        } catch (cancel: CancellationException) {
            job.message = "Transfer cancelled"
            job.state = "cancelled"
        } catch (error: Exception) {
            job.message = error.message ?: error.toString()
            job.state = "failed"
        }
    }

    private fun prepareItem(job: Job, tree: Uri, sourcePath: String, destinationPath: String): Item {
        val source = try {
            resolve(tree, segments(sourcePath))
        } catch (error: Exception) {
            return Item(sourcePath, null, "failed", error.message ?: "Source not found")
        }

        if (source.isDirectory &&
            (destinationPath == sourcePath || destinationPath.startsWith("$sourcePath/"))
        ) {
            return Item(sourcePath, null, "failed", "A folder cannot be copied or moved into itself")
        }
        val sourceParent = sourcePath.substringBeforeLast('/', "")
        if (job.operation == "move" && sourceParent == destinationPath) {
            return Item(sourcePath, null, "skipped", "The item is already in this folder")
        }

        return try {
            Item(sourcePath, scan(job, tree, source, sourcePath), null, "")
        } catch (cancel: CancellationException) {
            throw cancel
        } catch (error: Exception) {
            Item(sourcePath, null, "failed", error.message ?: "Could not read the source")
        }
    }

    private fun scan(job: Job, tree: Uri, entry: Entry, path: String): SourceNode {
        checkCancelled(job)
        val node = SourceNode(entry, path)
        if (entry.isDirectory) {
            for (child in queryChildren(tree, entry)) {
                node.children.add(scan(job, tree, child, "$path/${child.name}"))
            }
        } else {
            job.totalFiles += 1
            if (entry.size > 0L) job.totalBytes += entry.size
        }
        return node
    }

    private fun processItem(
        job: Job,
        tree: Uri,
        destination: Entry,
        destinationPath: String,
        destinationNames: MutableSet<String>,
        item: Item,
        onPathMoved: (String, String) -> Unit
    ) {
        val sourceNode = item.tree ?: return
        val created = mutableListOf<Entry>()
        var sourceRemovalStarted = false
        try {
            job.currentName = sourceNode.entry.name
            val wantedName = uniqueName(destinationNames, sourceNode.entry.name, sourceNode.entry.isDirectory)

            job.phase = "copying"
            val copied = copyNode(job, tree, sourceNode, destination, wantedName, created)
            destinationNames.add(wantedName.lowercase())
            destinationNames.add(copied.dest.name.lowercase())

            job.phase = "verifying"
            verifyTree(job, tree, copied)

            if (job.operation == "move") {
                job.phase = "preflight"
                preflightSourceTree(job, tree, sourceNode, copied)
            }

            val newPath = listOf(destinationPath, copied.dest.name)
                .filter { it.isNotEmpty() }
                .joinToString("/")

            if (job.operation == "copy") {
                job.results.add(
                    itemResult(item.sourcePath, "done", "Copied and verified").put("dest_path", newPath)
                )
                return
            }

            // Last chance to cancel: after this point the verified copy exists and removal starts.
            checkCancelled(job)
            job.phase = "removing"
            sourceRemovalStarted = true
            val leftovers = mutableListOf<String>()
            val removed = removeSource(job, tree, sourceNode, copied, leftovers)
            val result = itemResult(
                item.sourcePath,
                "done",
                if (removed) "Moved and verified" else "Copied and verified, but some source items were kept"
            ).put("dest_path", newPath).put("source_removed", removed)
            if (leftovers.isNotEmpty()) result.put("leftover", JSONArray(leftovers))
            job.results.add(result)
            if (removed) onPathMoved(item.sourcePath, newPath)
        } catch (cancel: CancellationException) {
            if (sourceRemovalStarted) {
                job.results.add(
                    itemResult(
                        item.sourcePath,
                        "failed",
                        "Cancellation occurred during source removal. The verified destination was retained; inspect both locations because the source may be partially removed."
                    ).put("dest_retained", true)
                )
            } else {
                val kept = rollback(tree, created)
                job.results.add(
                    itemResult(item.sourcePath, "cancelled", "Cancelled before source removal. The source was not changed.")
                        .put("kept_partial", JSONArray(kept))
                )
            }
            throw cancel
        } catch (error: Exception) {
            if (sourceRemovalStarted) {
                job.results.add(
                    itemResult(
                        item.sourcePath,
                        "failed",
                        (error.message ?: error.toString()) +
                            " Source removal had started. The verified destination was retained; inspect both locations because the source may be partially removed."
                    ).put("dest_retained", true)
                )
            } else {
                val kept = rollback(tree, created)
                job.results.add(
                    itemResult(
                        item.sourcePath,
                        "failed",
                        (error.message ?: error.toString()) + " The source was not changed."
                    ).put("kept_partial", JSONArray(kept))
                )
            }
        }
    }

    // ------------------------------------------------------------------ copy

    private fun copyNode(
        job: Job,
        tree: Uri,
        source: SourceNode,
        destinationParent: Entry,
        name: String,
        created: MutableList<Entry>
    ): CopiedNode {
        checkCancelled(job)
        val dest = createEntry(tree, destinationParent, name, source.entry, created)
        val node = CopiedNode(source, dest)
        if (source.entry.isDirectory) {
            for (child in source.children) {
                node.children.add(copyNode(job, tree, child, dest, child.entry.name, created))
            }
        } else {
            job.currentName = source.entry.name
            copyContent(job, source.entry, dest, node)
            job.doneFiles += 1
        }
        return node
    }

    private fun createEntry(
        tree: Uri,
        parent: Entry,
        name: String,
        source: Entry,
        created: MutableList<Entry>
    ): Entry {
        val mime = if (source.isDirectory) DIR_MIME else source.mimeType
        val createdUri = DocumentsContract.createDocument(resolver, parent.uri, mime, name)
            ?: throw IOException("The storage provider could not create: $name")
        var entry = stat(tree, createdUri)
            ?: throw IOException("Could not read the created item: $name")
        created.add(entry)

        if (entry.name != name) {
            // Some providers append an extension or alter the name. Try to restore the exact name.
            try {
                val renamedUri = DocumentsContract.renameDocument(resolver, entry.uri, name)
                if (renamedUri != null) {
                    val renamed = stat(tree, renamedUri)
                    if (renamed != null) {
                        created[created.size - 1] = renamed
                        entry = renamed
                    }
                }
            } catch (_: Exception) {
                // Keep the provider's name; verification works on document ids, not names.
            }
        }
        return entry
    }

    private fun copyContent(job: Job, source: Entry, dest: Entry, node: CopiedNode) {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(BUFFER_SIZE)
        var written = 0L
        val input = resolver.openInputStream(source.uri)
            ?: throw IOException("Could not open the source file: ${source.name}")
        input.use { inStream ->
            val output = resolver.openOutputStream(dest.uri, "wt")
                ?: throw IOException("Could not open the destination file: ${dest.name}")
            output.use { outStream ->
                while (true) {
                    checkCancelled(job)
                    val read = inStream.read(buffer)
                    if (read < 0) break
                    outStream.write(buffer, 0, read)
                    digest.update(buffer, 0, read)
                    written += read
                    job.copiedBytes += read
                }
                outStream.flush()
            }
        }
        node.bytes = written
        node.sha256 = digest.digest()
    }

    // ------------------------------------------------------------------ verify

    private fun verifyTree(job: Job, tree: Uri, node: CopiedNode) {
        checkCancelled(job)
        if (node.source.entry.isDirectory) {
            val actual = queryChildren(tree, node.dest)
            if (actual.size != node.children.size || actual.size != node.source.children.size) {
                throw IOException("Folder contents do not match: ${node.source.path}")
            }
            val actualIds = actual.map { it.documentId }.toSet()
            for (child in node.children) {
                if (child.dest.documentId !in actualIds) {
                    throw IOException("A copied item is missing: ${child.source.path}")
                }
                verifyTree(job, tree, child)
            }
        } else {
            verifyFile(job, tree, node)
        }
    }

    private fun verifyFile(job: Job, tree: Uri, node: CopiedNode) {
        val current = stat(tree, node.dest.uri)
            ?: throw IOException("A copied file is missing: ${node.source.path}")
        if (current.isDirectory) throw IOException("A copied file became a folder: ${node.source.path}")
        if (current.size >= 0L && current.size != node.bytes) {
            throw IOException("Size mismatch for: ${node.source.path}")
        }
        val expected = node.sha256 ?: throw IOException("Missing checksum for: ${node.source.path}")

        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(BUFFER_SIZE)
        var total = 0L
        val stream = resolver.openInputStream(node.dest.uri)
            ?: throw IOException("Could not read back: ${node.source.path}")
        stream.use { input ->
            while (true) {
                checkCancelled(job)
                val read = input.read(buffer)
                if (read < 0) break
                digest.update(buffer, 0, read)
                total += read
                job.verifiedBytes += read
            }
        }
        if (total != node.bytes || !MessageDigest.isEqual(expected, digest.digest())) {
            throw IOException("Verification failed for: ${node.source.path}")
        }
    }

    // ------------------------------------------------------------------ remove source (move only)

    /**
     * Read-only preflight for the complete source tree.
     * No source document is deleted unless every node still matches the scanned tree
     * and every source file still has the checksum recorded during copying.
     */
    private fun preflightSourceTree(
        job: Job,
        tree: Uri,
        node: SourceNode,
        copied: CopiedNode
    ) {
        checkCancelled(job)

        if (copied.source !== node) {
            throw IOException("Source/destination mapping changed: ${node.path}")
        }

        val current = stat(tree, node.entry.uri)
            ?: throw IOException("Source item disappeared: ${node.path}")

        if (!sameSourceEntry(current, node.entry)) {
            throw IOException("Source item changed since scanning: ${node.path}")
        }

        if (node.entry.isDirectory) {
            val actual = queryChildren(tree, current)
            val expectedIds = node.children.map { it.entry.documentId }.toSet()
            val actualIds = actual.map { it.documentId }.toSet()

            if (actual.size != node.children.size || actualIds != expectedIds) {
                throw IOException("Source folder contents changed: ${node.path}")
            }

            if (copied.children.size != node.children.size) {
                throw IOException("Destination mapping is incomplete: ${node.path}")
            }

            val copiedById = copied.children.associateBy {
                it.source.entry.documentId
            }

            for (child in node.children) {
                val copiedChild = copiedById[child.entry.documentId]
                    ?: throw IOException("Destination mapping is missing: ${child.path}")
                preflightSourceTree(job, tree, child, copiedChild)
            }
        } else {
            val expected = copied.sha256
                ?: throw IOException("Missing copied checksum: ${node.path}")
            val (bytes, actualHash) = hashSource(job, current)

            if (bytes != copied.bytes ||
                !MessageDigest.isEqual(expected, actualHash)
            ) {
                throw IOException("Source checksum changed: ${node.path}")
            }
        }
    }

    /**
     * Deletes bottom-up. Every file is checked again immediately before deletion.
     * The verified destination must be retained if removal fails after it starts.
     */
    private fun removeSource(
        job: Job,
        tree: Uri,
        node: SourceNode,
        copied: CopiedNode,
        leftovers: MutableList<String>
    ): Boolean {
        checkCancelled(job)

        if (copied.source !== node) {
            leftovers.add(node.path)
            return false
        }

        if (!node.entry.isDirectory) {
            if (!sourceUnchanged(job, tree, node, copied)) {
                leftovers.add(node.path)
                return false
            }
            checkCancelled(job)
            return if (deleteQuietly(node.entry.uri)) {
                true
            } else {
                leftovers.add(node.path)
                false
            }
        }

        var everythingRemoved = true
        val copiedById = copied.children.associateBy {
            it.source.entry.documentId
        }

        for (child in node.children) {
            checkCancelled(job)
            val copiedChild = copiedById[child.entry.documentId]
            if (copiedChild == null ||
                !removeSource(job, tree, child, copiedChild, leftovers)
            ) {
                everythingRemoved = false
            }
        }

        if (!everythingRemoved) {
            leftovers.add(node.path)
            return false
        }

        val current = stat(tree, node.entry.uri)
        if (current == null || !sameSourceEntry(current, node.entry)) {
            leftovers.add(node.path)
            return false
        }

        val stillThere = try {
            queryChildren(tree, current).isNotEmpty()
        } catch (_: Exception) {
            true
        }

        if (stillThere) {
            leftovers.add(node.path)
            return false
        }

        checkCancelled(job)
        if (!deleteQuietly(node.entry.uri)) {
            leftovers.add(node.path)
            return false
        }
        return true
    }

    private fun sourceUnchanged(
        job: Job,
        tree: Uri,
        node: SourceNode,
        copied: CopiedNode
    ): Boolean {
        val now = stat(tree, node.entry.uri) ?: return false
        if (!sameSourceEntry(now, node.entry) || now.isDirectory) return false

        val expected = copied.sha256 ?: return false
        val (bytes, actualHash) = hashSource(job, now)

        return bytes == copied.bytes &&
            MessageDigest.isEqual(expected, actualHash)
    }

    private fun sameSourceEntry(now: Entry, original: Entry): Boolean {
        if (now.documentId != original.documentId) return false
        if (now.name != original.name) return false
        if (now.mimeType != original.mimeType) return false
        if (now.isDirectory != original.isDirectory) return false

        // SAF providers may report unknown size or modification time.
        if (now.size >= 0L && original.size >= 0L &&
            now.size != original.size
        ) return false

        if (now.lastModified > 0L && original.lastModified > 0L &&
            now.lastModified != original.lastModified
        ) return false

        return true
    }

    private fun hashSource(job: Job, entry: Entry): Pair<Long, ByteArray> {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(BUFFER_SIZE)
        var total = 0L

        val stream = resolver.openInputStream(entry.uri)
            ?: throw IOException("Could not read source file: ${entry.name}")

        stream.use { input ->
            while (true) {
                checkCancelled(job)
                val read = input.read(buffer)
                if (read < 0) break
                digest.update(buffer, 0, read)
                total += read
            }
        }

        return Pair(total, digest.digest())
    }

    // ------------------------------------------------------------------ rollback

    /** Removes only documents created by this job. Returns names that had to be kept. */
    private fun rollback(tree: Uri, created: List<Entry>): List<String> {
        val kept = mutableListOf<String>()
        for (entry in created.asReversed()) {
            try {
                if (entry.isDirectory && queryChildren(tree, entry).isNotEmpty()) {
                    kept.add(entry.name)
                    continue
                }
                if (!deleteQuietly(entry.uri)) kept.add(entry.name)
            } catch (_: Exception) {
                kept.add(entry.name)
            }
        }
        return kept
    }

    private fun deleteQuietly(uri: Uri): Boolean {
        return try {
            DocumentsContract.deleteDocument(resolver, uri)
        } catch (_: Exception) {
            false
        }
    }

    // ------------------------------------------------------------------ naming

    private fun uniqueName(existing: Set<String>, name: String, isDirectory: Boolean): String {
        if (name.lowercase() !in existing) return name
        val dot = if (isDirectory) -1 else name.lastIndexOf('.')
        val base = if (dot > 0) name.substring(0, dot) else name
        val extension = if (dot > 0) name.substring(dot) else ""
        var counter = 2
        while (true) {
            val candidate = "$base ($counter)$extension"
            if (candidate.lowercase() !in existing) return candidate
            counter += 1
        }
    }

    // ------------------------------------------------------------------ SAF helpers

    private fun segments(path: String): List<String> {
        val clean = path.trim()
        if (clean.startsWith("/") || clean.startsWith("\\")) {
            throw IllegalArgumentException("Absolute paths are not allowed")
        }
        val parts = clean.replace('\\', '/').split('/').filter { it.isNotBlank() && it != "." }
        if (parts.any { it == ".." || it.contains('\u0000') }) {
            throw IllegalArgumentException("Invalid project path")
        }
        return parts
    }

    private fun normalizeSources(paths: List<String>): List<String> {
        val cleaned = paths.map { segments(it).joinToString("/") }.distinct()
        if (cleaned.any { it.isEmpty() }) {
            throw IllegalArgumentException("The project root cannot be copied or moved")
        }
        // A selected folder already includes its selected descendants.
        return cleaned.filter { candidate ->
            cleaned.none { other -> other != candidate && candidate.startsWith("$other/") }
        }
    }

    private fun resolve(tree: Uri, parts: List<String>): Entry {
        val rootId = DocumentsContract.getTreeDocumentId(tree)
        var current = Entry(
            rootId,
            DocumentsContract.buildDocumentUriUsingTree(tree, rootId),
            "", DIR_MIME, true, -1L, 0L
        )
        for (segment in parts) {
            if (!current.isDirectory) throw IllegalArgumentException("A parent path is not a folder")
            current = queryChildren(tree, current).firstOrNull { it.name == segment }
                ?: throw java.io.FileNotFoundException("Not found: ${parts.joinToString("/")}")
        }
        return current
    }

    private val projection = arrayOf(
        DocumentsContract.Document.COLUMN_DOCUMENT_ID,
        DocumentsContract.Document.COLUMN_DISPLAY_NAME,
        DocumentsContract.Document.COLUMN_MIME_TYPE,
        DocumentsContract.Document.COLUMN_SIZE,
        DocumentsContract.Document.COLUMN_LAST_MODIFIED
    )

    private fun queryChildren(tree: Uri, parent: Entry): List<Entry> {
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parent.documentId)
        val output = mutableListOf<Entry>()
        resolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
            while (cursor.moveToNext()) {
                output.add(entryFromCursor(tree, cursor))
            }
        }
        return output
    }

    private fun stat(tree: Uri, uri: Uri): Entry? {
        val id = DocumentsContract.getDocumentId(uri)
        val documentUri = DocumentsContract.buildDocumentUriUsingTree(tree, id)
        resolver.query(documentUri, projection, null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) return entryFromCursor(tree, cursor)
        }
        return null
    }

    private fun entryFromCursor(tree: Uri, cursor: android.database.Cursor): Entry {
        val id = cursor.getString(cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID))
        val nameIndex = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
        val mimeIndex = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
        val sizeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
        val modifiedIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
        val name = if (cursor.isNull(nameIndex)) "" else cursor.getString(nameIndex)
        val mime = if (cursor.isNull(mimeIndex)) "application/octet-stream" else cursor.getString(mimeIndex)
        val size = if (sizeIndex < 0 || cursor.isNull(sizeIndex)) -1L else cursor.getLong(sizeIndex)
        val modified = if (modifiedIndex < 0 || cursor.isNull(modifiedIndex)) 0L else cursor.getLong(modifiedIndex)
        return Entry(
            id,
            DocumentsContract.buildDocumentUriUsingTree(tree, id),
            name,
            mime,
            mime == DIR_MIME,
            size,
            modified
        )
    }

    // ------------------------------------------------------------------ reporting

    private fun checkCancelled(job: Job) {
        if (job.cancelRequested.get()) throw CancellationException("Transfer cancelled")
    }

    private fun itemResult(source: String, status: String, message: String): JSONObject =
        JSONObject().put("source", source).put("status", status).put("message", message)

    private fun status(job: Job): JSONObject = JSONObject()
        .put("success", true)
        .put("active", !job.isFinished())
        .put("job_id", job.id)
        .put("operation", job.operation)
        .put("state", job.state)
        .put("phase", job.phase)
        .put("current", job.currentName)
        .put("total_bytes", job.totalBytes)
        .put("copied_bytes", job.copiedBytes)
        .put("verified_bytes", job.verifiedBytes)
        .put("total_files", job.totalFiles)
        .put("done_files", job.doneFiles)
        .put("progress", job.progress())
        .put("message", job.message)
        .put("cancel_requested", job.cancelRequested.get())
        .put("results", JSONArray(job.results.toList()))
}
