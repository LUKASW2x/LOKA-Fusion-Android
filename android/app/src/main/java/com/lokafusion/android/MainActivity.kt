package com.lokafusion.android

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.JavascriptInterface
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import org.json.JSONObject

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var folderPickerPending = false

    companion object {
        private const val REQUEST_PROJECT_FOLDER = 4101
        private const val PREFS_NAME = "loka_project_storage"
        private const val PREF_TREE_URI = "project_tree_uri"
    }

    private inner class PythonBridge {

        @JavascriptInterface
        fun runPython(code: String): String {
            return try {
                if (!Python.isStarted()) {
                    "Python runtime is not started."
                } else {
                    Python.getInstance()
                        .getModule("python_runner")
                        .callAttr("run", code)
                        .toString()
                }
            } catch (error: Exception) {
                "Python error: ${error.message ?: error.toString()}"
            }
        }

        @JavascriptInterface
        fun resetPython(): String {
            return try {
                Python.getInstance()
                    .getModule("python_runner")
                    .callAttr("reset")
                    .toString()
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

                        val intent = Intent(
                            Intent.ACTION_OPEN_DOCUMENT_TREE
                        ).apply {
                            addFlags(
                                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                                Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                                Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                                Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
                            )
                        }

                        startActivityForResult(
                            intent,
                            REQUEST_PROJECT_FOLDER
                        )
                    } catch (error: Exception) {
                        folderPickerPending = false
                        sendFolderResult(
                            JSONObject()
                                .put("success", false)
                                .put("message", error.message ?: "Could not open folder picker")
                        )
                    }
                }
            }

            return JSONObject()
                .put("success", true)
                .put("pending", true)
                .toString()
        }

        @JavascriptInterface
        fun getSelectedProjectFolder(): String {
            val uri = getSharedPreferences(
                PREFS_NAME,
                MODE_PRIVATE
            ).getString(PREF_TREE_URI, null)

            return JSONObject()
                .put("success", uri != null)
                .put("uri", uri ?: JSONObject.NULL)
                .toString()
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
            if (!Python.isStarted()) {
                Python.start(AndroidPlatform(this))
            }

            val result = Python.getInstance()
                .getModule("runtime_check")
                .callAttr("run")
                .toString()

            Log.i("LOKA_FUSION", result)
        } catch (error: Exception) {
            Log.e("LOKA_FUSION", "Python startup failed", error)
        }

        webView.loadUrl("file:///android_asset/interface/index.html")
    }

    @Deprecated("Deprecated in Android API, retained for compatibility")
    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        super.onActivityResult(requestCode, resultCode, data)

        if (requestCode != REQUEST_PROJECT_FOLDER) return

        folderPickerPending = false

        if (resultCode != RESULT_OK || data?.data == null) {
            sendFolderResult(
                JSONObject()
                    .put("success", false)
                    .put("cancelled", true)
                    .put("message", "Folder selection cancelled")
            )
            return
        }

        val treeUri = data.data!!

        try {
            val grantedFlags = data.flags and (
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            )

            contentResolver.takePersistableUriPermission(
                treeUri,
                grantedFlags
            )

            getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString(PREF_TREE_URI, treeUri.toString())
                .apply()

            sendFolderResult(
                JSONObject()
                    .put("success", true)
                    .put("uri", treeUri.toString())
            )

            Log.i("LOKA_FUSION", "Project folder permission saved")

        } catch (error: Exception) {
            sendFolderResult(
                JSONObject()
                    .put("success", false)
                    .put("message", error.message ?: "Could not save folder permission")
            )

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
