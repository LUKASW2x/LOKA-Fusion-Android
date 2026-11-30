package com.lokafusion.android

import android.content.Context
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/**
 * LOKA local Linux command manager.
 *
 * This class deliberately does not download or unpack a rootfs. The next
 * integration phase supplies the verified PRoot native payload and Debian
 * root filesystem. Until then status() reports the missing prerequisites.
 */
class LinuxRuntimeManager(context: Context) {
    private val appContext = context.applicationContext
    private val runtimeDir = File(appContext.filesDir, "linux")
    private val rootfsDir = File(runtimeDir, "rootfs")
    private val tempDir = File(runtimeDir, "tmp")
    private val nativeDir = File(appContext.applicationInfo.nativeLibraryDir ?: "")
    private val prootFile = File(nativeDir, "libproot.so")
    private val loaderFile = File(nativeDir, "libproot_loader.so")
    private val executor = Executors.newCachedThreadPool()

    private data class Job(
        val id: String,
        @Volatile var state: String = "queued",
        @Volatile var stdout: String = "",
        @Volatile var stderr: String = "",
        @Volatile var returnCode: Int? = null,
        @Volatile var timedOut: Boolean = false,
        @Volatile var error: String? = null,
        @Volatile var process: Process? = null,
        @Volatile var cwd: String = "/root"
    )

    private val jobs = ConcurrentHashMap<String, Job>()
    @Volatile private var currentCwd = "/root"
    @Volatile private var activeJobId: String? = null

    init {
        runtimeDir.mkdirs()
        tempDir.mkdirs()
    }

    fun status(): JSONObject {
        val abi = Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown"
        val supported = abi == "arm64-v8a"
        val rootfsReady = File(rootfsDir, "bin/sh").canExecute() ||
            File(rootfsDir, "bin/sh").isFile
        val prootReady = prootFile.isFile && prootFile.canExecute() &&
            loaderFile.isFile
        val state = when {
            !supported -> "unsupported_architecture"
            !prootReady -> "missing_proot_payload"
            !rootfsReady -> "missing_debian_rootfs"
            else -> "ready"
        }
        return JSONObject()
            .put("success", true)
            .put("state", state)
            .put("architecture", abi)
            .put("supported", supported)
            .put("prootReady", prootReady)
            .put("rootfsReady", rootfsReady)
            .put("cwd", currentCwd)
            .put("runtimePath", runtimeDir.absolutePath)
            .put("message", when (state) {
                "unsupported_architecture" -> "هذه النسخة تحتاج جهاز ARM64."
                "missing_proot_payload" -> "ملفات PRoot الأصلية لم تُدمج في APK بعد."
                "missing_debian_rootfs" -> "نظام Debian لم يُثبّت بعد."
                else -> "بيئة Linux جاهزة."
            })
    }

    fun startCommand(command: String, timeoutSeconds: Int): JSONObject {
        val clean = command.trim()
        if (clean.isEmpty()) return error("اكتب أمرًا أولاً.")
        if (clean.length > 8192) return error("الأمر أطول من الحد المسموح.")
        val check = status()
        if (check.optString("state") != "ready") {
            return JSONObject()
                .put("success", false)
                .put("state", check.optString("state"))
                .put("message", check.optString("message"))
        }

        val timeout = timeoutSeconds.coerceIn(1, 300)
        val id = UUID.randomUUID().toString()
        val job = Job(id = id, cwd = currentCwd)
        jobs[id] = job
        activeJobId = id
        executor.execute { execute(job, clean, timeout) }
        return JSONObject()
            .put("success", true)
            .put("jobId", id)
            .put("state", "queued")
    }

    fun commandStatus(id: String): JSONObject {
        val job = jobs[id] ?: return error("لم يتم العثور على العملية.")
        return JSONObject()
            .put("success", true)
            .put("jobId", id)
            .put("state", job.state)
            .put("stdout", job.stdout)
            .put("stderr", job.stderr)
            .put("returncode", job.returnCode ?: JSONObject.NULL)
            .put("timed_out", job.timedOut)
            .put("cwd", job.cwd)
            .put("error", job.error ?: JSONObject.NULL)
            .put("running", job.state == "running" || job.state == "queued")
    }

    fun stopCommand(id: String?): JSONObject {
        val targetId = id ?: activeJobId
            ?: return JSONObject().put("success", true).put("stopped", false)
        val job = jobs[targetId]
            ?: return JSONObject().put("success", true).put("stopped", false)
        val process = job.process
        if (process == null || job.state !in setOf("queued", "running")) {
            return JSONObject().put("success", true).put("stopped", false)
        }
        job.state = "stopping"
        process.destroy()
        executor.execute {
            try {
                if (!process.waitFor(700, TimeUnit.MILLISECONDS)) process.destroyForcibly()
            } catch (_: Exception) {
                process.destroyForcibly()
            }
        }
        return JSONObject().put("success", true).put("stopped", true)
    }

    private fun execute(job: Job, command: String, timeoutSeconds: Int) {
        var process: Process? = null
        try {
            if (job.state == "stopping") {
                job.state = "stopped"
                return
            }
            tempDir.mkdirs()
            val quotedCwd = "'" + job.cwd.replace("'", "'\\''") + "'"
            val shellScript = """
                cd -- $quotedCwd 2>/dev/null || cd /root
                { $command
                }
                __loka_rc=${'$'}?
                printf '\n__LOKA_CWD__%s\n' "${'$'}PWD"
                exit "${'$'}__loka_rc"
            """.trimIndent()

            val commandLine = arrayListOf(
                prootFile.absolutePath,
                "--link2symlink",
                "-0",
                "-r", rootfsDir.absolutePath,
                "-w", job.cwd,
                "-b", "/dev",
                "-b", "/proc",
                "-b", "/sys",
                "-b", "${tempDir.absolutePath}:/tmp",
                "/bin/sh", "-lc", shellScript
            )
            val builder = ProcessBuilder(commandLine)
            builder.directory(runtimeDir)
            builder.environment()["PROOT_LOADER"] = loaderFile.absolutePath
            builder.environment()["LD_LIBRARY_PATH"] = nativeDir.absolutePath
            builder.environment()["HOME"] = "/root"
            builder.environment()["TMPDIR"] = "/tmp"
            builder.environment()["TERM"] = "xterm-256color"

            val startedProcess = builder.start()
            process = startedProcess
            job.process = startedProcess
            job.state = "running"

            val out = StringBuilder()
            val err = StringBuilder()
            val outThread = thread(name = "loka-linux-stdout") {
                startedProcess.inputStream.bufferedReader().useLines { lines ->
                    lines.forEach { appendBounded(out, it + "\n") }
                }
            }
            val errThread = thread(name = "loka-linux-stderr") {
                startedProcess.errorStream.bufferedReader().useLines { lines ->
                    lines.forEach { appendBounded(err, it + "\n") }
                }
            }

            val finished = startedProcess.waitFor(timeoutSeconds.toLong(), TimeUnit.SECONDS)
            if (!finished) {
                job.timedOut = true
                startedProcess.destroy()
                if (!startedProcess.waitFor(700, TimeUnit.MILLISECONDS)) startedProcess.destroyForcibly()
            }
            outThread.join(1000)
            errThread.join(1000)

            val marker = Regex("\\n__LOKA_CWD__(.*?)\\s*$")
            val output = out.toString()
            val match = marker.find(output)
            if (match != null) {
                val candidate = match.groupValues[1].trim()
                if (candidate.startsWith("/") && !candidate.contains("/../")) {
                    job.cwd = candidate
                    currentCwd = candidate
                }
                job.stdout = output.removeRange(match.range).trimEnd()
            } else {
                job.stdout = output
            }
            job.stderr = err.toString()
            job.returnCode = if (finished) startedProcess.exitValue() else 124
            job.state = when {
                job.timedOut -> "timed_out"
                job.state == "stopping" -> "stopped"
                else -> "completed"
            }
        } catch (error: Exception) {
            job.error = error.message ?: error.toString()
            job.stderr = listOf(job.stderr, job.error).filter { it.isNotBlank() }.joinToString("\n")
            job.state = "failed"
            job.returnCode = -1
        } finally {
            job.process = null
            if (activeJobId == job.id) activeJobId = null
        }
    }

    private fun appendBounded(target: StringBuilder, value: String) {
        synchronized(target) {
            val limit = 1024 * 1024
            if (target.length >= limit) return
            val remaining = limit - target.length
            target.append(if (value.length <= remaining) value else value.substring(0, remaining))
        }
    }

    private fun error(message: String) = JSONObject()
        .put("success", false)
        .put("message", message)
}
