import ivm from "isolated-vm"
import * as esbuild from "esbuild"

/**
 * Runs the provided code in a secure isolated-vm sandbox.
 * @param {string} code - The JS/TS code to execute.
 * @param {string} language - The language of the code ('javascript' or 'typescript').
 * @param {function} onOutput - Callback invoked with { type: 'stdout'|'stderr', text: string }.
 */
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

  // Create an isolate with a 128MB memory limit
  const isolate = new ivm.Isolate({ memoryLimit: 128 })
  
  try {
    const context = await isolate.createContext()
    const jail = context.global
    
    // Allow the jail to reference itself as global
    await jail.set("global", jail.derefInto())
    
    // Inject the logging infrastructure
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
            outputCallback.applyDoubleUndefined(undefined, ['stdout', text]);
          }
        },
        error: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.applyDoubleUndefined(undefined, ['stderr', text]);
          }
        },
        warn: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.applyDoubleUndefined(undefined, ['stderr', 'Warning: ' + text]);
          }
        },
        info: function(...args) {
          if (outputCallback) {
            const text = args.map(formatArg).join(' ') + '\\n';
            outputCallback.applyDoubleUndefined(undefined, ['stdout', text]);
          }
        }
      };
    `)

    // Create a Reference to our node-side onOutput callback
    const callbackRef = new ivm.Reference((type, text) => {
      onOutput({ type, text })
    })

    const setupCallback = await jail.get("setupCallback")
    await setupCallback.apply(undefined, [callbackRef])

    // Compile and run script with a 10-second timeout limit
    const script = await isolate.compileScript(jsCode)
    await script.run(context, { timeout: 10000 })
    
    callbackRef.release()
  } catch (err) {
    let errMsg = err.message
    if (err.message.includes("Script execution timed out")) {
      errMsg = "Execution Timeout: Code took longer than 10 seconds to execute."
    }
    onOutput({ type: "stderr", text: `Runtime Error: ${errMsg}\n` })
  } finally {
    isolate.dispose()
  }
}
