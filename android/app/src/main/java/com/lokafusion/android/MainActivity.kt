package com.lokafusion.android

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.DocumentsContract
import android.database.Cursor
import android.util.Log
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.JavascriptInterface
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStreamReader
import java.io.OutputStreamWriter

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var folderPickerPending = false
    @Volatile
    private var currentProjectFile: String? = null

    companion object {
        private const val REQUEST_PROJECT_FOLDER = 4101
        private const val PREFS_NAME = "loka_project_storage"
        private const val PREF_TREE_URI = "project_tree_uri"

        @Volatile
        private var sharedTransferManager: FileTransferManager? = null
    }

    // One process-wide manager so a running transfer survives Activity re-creation.
    private fun transferManager(): FileTransferManager = synchronized(MainActivity::class.java) {
        sharedTransferManager
            ?: FileTransferManager(applicationContext.contentResolver).also { sharedTransferManager = it }
    }

    private fun remapOpenFile(oldPath: String, newPath: String) {
        val open = currentProjectFile ?: return
        currentProjectFile = when {
            open == oldPath -> newPath
            open.startsWith("$oldPath/") -> newPath + open.removePrefix(oldPath)
            else -> open
        }
    }

    private data class ProjectDocument(val documentId: String, val uri: Uri, val name: String, val mimeType: String)

    private fun resultError(error: Throwable): String = JSONObject()
        .put("success", false)
        .put("message", error.message ?: error.toString())
        .toString()

    private fun selectedTreeUri(): Uri {
        val value = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            .getString(PREF_TREE_URI, null)
            ?: throw IllegalStateException("Choose a project folder first")
        return Uri.parse(value)
    }

    private fun rootDocument(treeUri: Uri): ProjectDocument {
        val documentId = DocumentsContract.getTreeDocumentId(treeUri)
        val uri = DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId)
        return ProjectDocument(documentId, uri, "", DocumentsContract.Document.MIME_TYPE_DIR)
    }

    private fun pathSegments(path: String): List<String> {
        val clean = path.trim()
        if (clean.startsWith("/") || clean.startsWith("\\")) {
            throw IllegalArgumentException("Absolute paths are not allowed")
        }
        val parts = clean.replace('\\', '/').split('/')
            .filter { it.isNotBlank() && it != "." }
        if (parts.any { it == ".." || it.contains('\u0000') }) {
            throw IllegalArgumentException("Invalid project path")
        }
        return parts
    }

    private fun queryChildren(treeUri: Uri, parent: ProjectDocument): List<ProjectDocument> {
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
            treeUri,
            parent.documentId
        )
        val projection = arrayOf(
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
            DocumentsContract.Document.COLUMN_MIME_TYPE
        )
        val output = mutableListOf<ProjectDocument>()
        contentResolver.query(childrenUri, projection, null, null, null)?.use { cursor: Cursor ->
            val idColumn = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
            val nameColumn = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
            val mimeColumn = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
            while (cursor.moveToNext()) {
                val id = cursor.getString(idColumn)
                val name = cursor.getString(nameColumn) ?: ""
                val mime = cursor.getString(mimeColumn) ?: "application/octet-stream"
                val uri = DocumentsContract.buildDocumentUriUsingTree(treeUri, id)
                output.add(ProjectDocument(id, uri, name, mime))
            }
        }
        return output
    }

    private fun findDocument(treeUri: Uri, path: String): ProjectDocument {
        var current = rootDocument(treeUri)
        for (segment in pathSegments(path)) {
            if (current.mimeType != DocumentsContract.Document.MIME_TYPE_DIR) {
                throw IllegalArgumentException("A parent path is not a folder")
            }
            current = queryChildren(treeUri, current).firstOrNull { it.name == segment }
                ?: throw java.io.FileNotFoundException("Not found: $path")
        }
        return current
    }

    private fun findParentAndName(treeUri: Uri, path: String): Pair<ProjectDocument, String> {
        val segments = pathSegments(path)
        if (segments.isEmpty()) throw IllegalArgumentException("A file or folder name is required")
        val name = segments.last()
        if (name.isBlank()) throw IllegalArgumentException("A file or folder name is required")
        val parentPath = segments.dropLast(1).joinToString("/")
        val parent = findDocument(treeUri, parentPath)
        if (parent.mimeType != DocumentsContract.Document.MIME_TYPE_DIR) {
            throw IllegalArgumentException("Parent is not a folder")
        }
        return parent to name
    }

    private fun mimeTypeForName(name: String): String {
        return when (name.substringAfterLast('.', "").lowercase()) {
            "py" -> "text/x-python"
            "js", "mjs", "cjs" -> "text/javascript"
            "html", "htm" -> "text/html"
            "css" -> "text/css"
            "json" -> "application/json"
            "xml" -> "application/xml"
            "md", "markdown" -> "text/markdown"
            "yaml", "yml" -> "text/yaml"
            "toml" -> "application/toml"
            "txt", "log" -> "text/plain"
            "kt" -> "text/x-kotlin"
            "java" -> "text/x-java-source"
            "c", "h" -> "text/x-c"
            "cpp", "cc", "hpp" -> "text/x-c++src"
            "sh", "bash" -> "text/x-shellscript"
            "sql" -> "application/sql"
            else -> "application/octet-stream"
        }
    }

    private fun documentFromUri(
        treeUri: Uri,
        documentUri: Uri,
        fallbackName: String,
        fallbackMime: String
    ): ProjectDocument {
        val documentId = DocumentsContract.getDocumentId(documentUri)
        var displayName = fallbackName
        var mimeType = fallbackMime
        try {
            contentResolver.query(
                DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId),
                arrayOf(
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE
                ),
                null, null, null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val nameIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                    val mimeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
                    if (nameIndex >= 0 && !cursor.isNull(nameIndex)) displayName = cursor.getString(nameIndex)
                    if (mimeIndex >= 0 && !cursor.isNull(mimeIndex)) mimeType = cursor.getString(mimeIndex)
                }
            }
        } catch (_: Exception) {
            // Keep fallback values if the document provider query fails.
        }
        val stableUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId)
        return ProjectDocument(documentId, stableUri, displayName, mimeType)
    }

    private fun writeDocument(document: ProjectDocument, content: String) {
        contentResolver.openOutputStream(document.uri, "wt")
            ?.use { stream -> OutputStreamWriter(stream, Charsets.UTF_8).use { it.write(content) } }
            ?: throw IllegalStateException("Could not open file for writing")
    }

    private fun createDirectoryPath(treeUri: Uri, path: String): ProjectDocument {
        var current = rootDocument(treeUri)
        for (segment in pathSegments(path)) {
            val existing = queryChildren(treeUri, current).firstOrNull { it.name == segment }
            current = if (existing != null) {
                if (existing.mimeType != DocumentsContract.Document.MIME_TYPE_DIR) {
                    throw IllegalArgumentException("A file already uses this folder name: $segment")
                }
                existing
            } else {
                val createdUri = DocumentsContract.createDocument(
                    contentResolver,
                    current.uri,
                    DocumentsContract.Document.MIME_TYPE_DIR,
                    segment
                ) ?: throw IllegalStateException("Could not create folder: $segment")
                val id = DocumentsContract.getDocumentId(createdUri)
                ProjectDocument(id, createdUri, segment, DocumentsContract.Document.MIME_TYPE_DIR)
            }
        }
        return current
    }

    private inner class PythonBridge {

        @JavascriptInterface
        fun runPython(code: String): String {
            return try {
                if (!Python.isStarted()) {
                    "Python runtime is not started."
                } else {
                    Python.getInstance().getModule("python_runner").callAttr("run", code).toString()
                }
            } catch (error: Exception) {
                "Python error: ${error.message ?: error.toString()}"
            }
        }

        @JavascriptInterface
        fun resetPython(): String {
            return try {
                Python.getInstance().getModule("python_runner").callAttr("reset").toString()
            } catch (error: Exception) {
                "Python error: ${error.message ?: error.toString()}"
            }
        }

        @JavascriptInterface
        fun chooseProjectFolder(): String {
            runOnUiThread {
                if (!folderPickerPending) {
                    try {
                        folderPickerPending = true
                        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
                            addFlags(
                                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                                Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                                Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                                Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
                            )
                        }
                        startActivityForResult(intent, REQUEST_PROJECT_FOLDER)
                    } catch (error: Exception) {
                        folderPickerPending = false
                        sendFolderResult(JSONObject().put("success", false)
                            .put("message", error.message ?: "Could not open folder picker"))
                    }
                }
            }
            return JSONObject().put("success", true).put("pending", true).toString()
        }

        @JavascriptInterface
        fun getSelectedProjectFolder(): String {
            val uri = getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(PREF_TREE_URI, null)
            return JSONObject().put("success", uri != null).put("uri", uri ?: JSONObject.NULL).toString()
        }

        @JavascriptInterface
        fun listProjectFiles(path: String): String {
            return try {
                val tree = selectedTreeUri()
                val parent = findDocument(tree, path)
                if (parent.mimeType != DocumentsContract.Document.MIME_TYPE_DIR) {
                    throw IllegalArgumentException("Selected path is not a folder")
                }
                val entries = JSONArray()
                queryChildren(tree, parent).sortedWith(
                    compareBy<ProjectDocument> { it.mimeType != DocumentsContract.Document.MIME_TYPE_DIR }
                        .thenBy { it.name.lowercase() }
                ).forEach { item ->
                    val fullPath = listOf(pathSegments(path).joinToString("/"), item.name)
                        .filter { it.isNotEmpty() }.joinToString("/")
                    val metadata = contentResolver.query(
                        item.uri,
                        arrayOf(DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED),
                        null, null, null
                    )
                    var size = -1L
                    var modified = 0L
                    metadata?.use { cursor ->
                        if (cursor.moveToFirst()) {
                            val sizeIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
                            val modifiedIndex = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
                            if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) size = cursor.getLong(sizeIndex)
                            if (modifiedIndex >= 0 && !cursor.isNull(modifiedIndex)) modified = cursor.getLong(modifiedIndex)
                        }
                    }
                    val isDirectory = item.mimeType == DocumentsContract.Document.MIME_TYPE_DIR
                    entries.put(JSONObject()
                        .put("name", item.name)
                        .put("path", fullPath)
                        .put("is_directory", isDirectory)
                        .put("is_file", !isDirectory)
                        .put("size", if (size >= 0) size else JSONObject.NULL)
                        .put("modified", if (modified > 0) modified else JSONObject.NULL))
                }
                JSONObject().put("success", true)
                    .put("path", pathSegments(path).joinToString("/").ifEmpty { "." })
                    .put("entries", entries).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun readProjectFile(path: String): String {
            return try {
                val document = findDocument(selectedTreeUri(), path)
                if (document.mimeType == DocumentsContract.Document.MIME_TYPE_DIR) {
                    throw IllegalArgumentException("Cannot open a folder as a file")
                }
                val text = contentResolver.openInputStream(document.uri)?.use { input ->
                    InputStreamReader(input, Charsets.UTF_8).readText()
                } ?: throw IllegalStateException("Could not read file")
                currentProjectFile = pathSegments(path).joinToString("/")
                JSONObject().put("success", true).put("path", currentProjectFile)
                    .put("text", text).put("cursor", text.length).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun saveProjectFile(path: String, content: String): String {
            return try {
                val targetPath = path.trim().ifEmpty { currentProjectFile ?: "" }
                if (targetPath.isEmpty()) throw IllegalArgumentException("Enter a file name or path first")
                val tree = selectedTreeUri()
                val document = try {
                    findDocument(tree, targetPath)
                } catch (_: java.io.FileNotFoundException) {
                    val (parent, name) = findParentAndName(tree, targetPath)
                    val mimeType = mimeTypeForName(name)
                    val created = DocumentsContract.createDocument(
                        contentResolver, parent.uri, mimeType, name
                    ) ?: throw IllegalStateException("Could not create file")
                    documentFromUri(tree, created, name, mimeType)
                }
                if (document.mimeType == DocumentsContract.Document.MIME_TYPE_DIR) {
                    throw IllegalArgumentException("The selected path is a folder")
                }
                writeDocument(document, content)
                val parentPath = pathSegments(targetPath).dropLast(1).joinToString("/")
                currentProjectFile = listOf(parentPath, document.name)
                    .filter { it.isNotEmpty() }.joinToString("/")
                JSONObject().put("success", true).put("saved_path", currentProjectFile).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun saveProjectFileAs(path: String, content: String): String {
            return try {
                val tree = selectedTreeUri()
                val (parent, name) = findParentAndName(tree, path)
                if (queryChildren(tree, parent).any { it.name == name }) {
                    throw IllegalStateException("A file or folder with this name already exists")
                }
                val mimeType = mimeTypeForName(name)
                val created = DocumentsContract.createDocument(
                    contentResolver, parent.uri, mimeType, name
                ) ?: throw IllegalStateException("Could not create the new file")
                val document = documentFromUri(tree, created, name, mimeType)
                writeDocument(document, content)
                val parentPath = pathSegments(path).dropLast(1).joinToString("/")
                currentProjectFile = listOf(parentPath, document.name)
                    .filter { it.isNotEmpty() }.joinToString("/")
                JSONObject().put("success", true).put("saved_path", currentProjectFile).toString()
            } catch (error: Exception) { resultError(error) }
        }

        private fun validatedEntryName(value: String): String {
            val name = value.trim()
            if (name.isEmpty() || name == "." || name == "..") {
                throw IllegalArgumentException("Enter a valid file or folder name")
            }
            if (name.contains('/') || name.contains('\\') || name.any { Character.isISOControl(it) }) {
                throw IllegalArgumentException("A name cannot contain path separators or control characters")
            }
            return name
        }

        @JavascriptInterface
        fun renameProjectEntry(path: String, requestedName: String): String {
            return try {
                val tree = selectedTreeUri()
                val oldPath = pathSegments(path).joinToString("/")
                if (oldPath.isEmpty()) throw IllegalArgumentException("The project root cannot be renamed")
                val oldDocument = findDocument(tree, oldPath)
                val newName = validatedEntryName(requestedName)
                val parentPath = pathSegments(oldPath).dropLast(1).joinToString("/")
                val parent = findDocument(tree, parentPath)
                if (parent.mimeType != DocumentsContract.Document.MIME_TYPE_DIR) {
                    throw IllegalArgumentException("Parent is not a folder")
                }

                if (oldDocument.name == newName) {
                    JSONObject().put("success", true)
                        .put("old_path", oldPath).put("new_path", oldPath)
                        .put("is_directory", oldDocument.mimeType == DocumentsContract.Document.MIME_TYPE_DIR)
                        .put("unchanged", true).toString()
                } else {
                    if (queryChildren(tree, parent).any {
                        it.name == newName && it.documentId != oldDocument.documentId
                    }) {
                        throw IllegalStateException("A file or folder with this name already exists")
                    }
                    val renamedUri = DocumentsContract.renameDocument(
                        contentResolver, oldDocument.uri, newName
                    ) ?: throw IllegalStateException("The storage provider could not rename this item")
                    val renamed = documentFromUri(tree, renamedUri, newName, oldDocument.mimeType)
                    val newPath = listOf(parentPath, renamed.name)
                        .filter { it.isNotEmpty() }.joinToString("/")

                    currentProjectFile = currentProjectFile?.let { openPath ->
                        when {
                            openPath == oldPath -> newPath
                            openPath.startsWith(oldPath + "/") -> newPath + openPath.removePrefix(oldPath)
                            else -> openPath
                        }
                    }

                    JSONObject().put("success", true)
                        .put("old_path", oldPath).put("new_path", newPath)
                        .put("is_directory", renamed.mimeType == DocumentsContract.Document.MIME_TYPE_DIR)
                        .put("unchanged", false).toString()
                }
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun deleteProjectEntry(path: String): String {
            return try {
                val tree = selectedTreeUri()
                val targetPath = pathSegments(path).joinToString("/")
                if (targetPath.isEmpty()) throw IllegalArgumentException("The project root cannot be deleted")
                val document = findDocument(tree, targetPath)
                val isDirectory = document.mimeType == DocumentsContract.Document.MIME_TYPE_DIR
                if (isDirectory && queryChildren(tree, document).isNotEmpty()) {
                    throw IllegalStateException("Folder is not empty. Remove its contents first")
                }
                val deleted = DocumentsContract.deleteDocument(contentResolver, document.uri)
                if (!deleted) throw IllegalStateException("The storage provider could not delete this item")

                val wasOpen = currentProjectFile?.let { openPath ->
                    openPath == targetPath || openPath.startsWith(targetPath + "/")
                } ?: false
                if (wasOpen) currentProjectFile = null

                JSONObject().put("success", true)
                    .put("deleted_path", targetPath)
                    .put("is_directory", isDirectory)
                    .put("was_open", wasOpen).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun createProjectDirectory(path: String): String {
            return try {
                val created = createDirectoryPath(selectedTreeUri(), path)
                JSONObject().put("success", true).put("path", pathSegments(path).joinToString("/")).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun newProjectFile(path: String): String {
            return try {
                val tree = selectedTreeUri()
                val (parent, name) = findParentAndName(tree, path)
                if (queryChildren(tree, parent).any { it.name == name }) {
                    throw IllegalStateException("A file or folder with this name already exists")
                }
                val mimeType = mimeTypeForName(name)
                val created = DocumentsContract.createDocument(
                    contentResolver, parent.uri, mimeType, name
                ) ?: throw IllegalStateException("Could not create the new file")
                val document = documentFromUri(tree, created, name, mimeType)
                writeDocument(document, "")
                val parentPath = pathSegments(path).dropLast(1).joinToString("/")
                currentProjectFile = listOf(parentPath, document.name)
                    .filter { it.isNotEmpty() }.joinToString("/")
                JSONObject().put("success", true)
                    .put("saved_path", currentProjectFile).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun startFileTransfer(operation: String, sourcePathsJson: String, destinationPath: String): String {
            return try {
                val array = JSONArray(sourcePathsJson)
                val sources = (0 until array.length()).map { array.getString(it) }
                transferManager().start(
                    selectedTreeUri(), operation, sources, destinationPath
                ) { oldPath, newPath -> remapOpenFile(oldPath, newPath) }.toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun getFileTransferStatus(jobId: String): String {
            return try {
                transferManager().status(jobId).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun cancelFileTransfer(jobId: String): String {
            return try {
                transferManager().cancel(jobId).toString()
            } catch (error: Exception) { resultError(error) }
        }

        @JavascriptInterface
        fun getActiveFileTransfer(): String {
            return try {
                transferManager().active().toString()
            } catch (error: Exception) { resultError(error) }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            webViewClient = WebViewClient()
        }
        webView.addJavascriptInterface(PythonBridge(), "LokaAndroid")
        setContentView(webView)
        try {
            if (!Python.isStarted()) Python.start(AndroidPlatform(this))
            val result = Python.getInstance().getModule("runtime_check").callAttr("run").toString()
            Log.i("LOKA_FUSION", result)
        } catch (error: Exception) {
            Log.e("LOKA_FUSION", "Python startup failed", error)
        }
        webView.loadUrl("file:///android_asset/interface/index.html")
    }

    @Deprecated("Deprecated in Android API, retained for compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_PROJECT_FOLDER) return
        folderPickerPending = false
        if (resultCode != RESULT_OK || data?.data == null) {
            sendFolderResult(JSONObject().put("success", false).put("cancelled", true)
                .put("message", "Folder selection cancelled"))
            return
        }
        val treeUri = data.data!!
        try {
            val grantedFlags = data.flags and (
                Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            )
            contentResolver.takePersistableUriPermission(treeUri, grantedFlags)
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putString(PREF_TREE_URI, treeUri.toString()).apply()
            currentProjectFile = null
            sendFolderResult(JSONObject().put("success", true).put("uri", treeUri.toString()))
            Log.i("LOKA_FUSION", "Project folder permission saved")
        } catch (error: Exception) {
            sendFolderResult(JSONObject().put("success", false)
                .put("message", error.message ?: "Could not save folder permission"))
            Log.e("LOKA_FUSION", "Folder permission failed", error)
        }
    }

    private fun sendFolderResult(result: JSONObject) {
        if (!::webView.isInitialized) return
        webView.post {
            webView.evaluateJavascript(
                "window.onLokaFolderPicked && window.onLokaFolderPicked(${result});",
                null
            )
        }
    }
}
