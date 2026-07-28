import ivm from "isolated-vm"
import * as esbuild from "esbuild"

// Runs user code safely in an isolated sandbox with a 10-second time limit
export async function runCode(code, language, onOutput) {
  let jsCode = code
  
  if (language === "typescript") {
    try {
      const result = esbuild.transformSync(code, {
        loader: "ts",
        target: "es2020",
        format: "cjs"
      })
      jsCode = result.code
    } catch (err) {
      onOutput({ type: "stderr", text: `TypeScript Compilation Error:\n${err.message}\n` })
      return
    }
  }

  const isolate = new ivm.Isolate({ memoryLimit: 128 })
  let callbackRef = null
  let context = null
  
  try {
    context = await isolate.createContext()
    const jail = context.global
    
    await jail.set("global", jail.derefInto())
    
    // Inject a console object so user code can log output back to us
    await context.evalClosure(`
      let outputCallback;
      global.setupCallback = function(cb) {
        outputCallback = cb;
      };
      
      const formatArg = (x) => {
        if (x === null) return 'null';
        if (x === undefined) return 'undefined';
        if (typeof x === 'object') {
          try {
            return JSON.stringify(x);
          } catch (e) {
            return '[Object]';
          }
        }
        return String(x);
      };

      global.console = {
        log: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.apply(undefined, ['stdout', text]);
          }
        },
        error: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.apply(undefined, ['stderr', text]);
          }
        },
        warn: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.apply(undefined, ['stderr', 'Warning: ' + text]);
          }
        },
        info: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.apply(undefined, ['stdout', text]);
          }
        }
      };
    `)

    // Wire the output callback into the sandbox
    callbackRef = new ivm.Reference((type, text) => {
      onOutput({ type, text })
    })

    const setupCallback = await jail.get("setupCallback")
    await setupCallback.apply(undefined, [callbackRef])

    const script = await isolate.compileScript(jsCode)
    await script.run(context, { timeout: 10000 })
  } catch (err) {
    let errMsg = err.message
    if (err.message.includes("Script execution timed out")) {
      errMsg = "Execution Timeout: Code took longer than 10 seconds to execute."
    }
    onOutput({ type: "stderr", text: `Runtime Error: ${errMsg}\n` })
  } finally {
    if (callbackRef) {
      try {
        callbackRef.release()
      } catch (e) {
        console.error("[sandbox] Failed to release callbackRef:", e)
      }
    }
    if (context) {
      try {
        context.release()
      } catch (e) {
        console.error("[sandbox] Failed to release context:", e)
      }
    }
    try {
      isolate.dispose()
    } catch (e) {
      console.error("[sandbox] Failed to dispose isolate:", e)
    }
  }
}

