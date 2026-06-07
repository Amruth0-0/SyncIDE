export const SUPPORTED_LANGUAGES = [
  "javascript",
  "typescript",
  "html",
  "css",
  "json",
  "python",
  "cpp",
  "c",
  "java",
  "csharp",
  "rust",
  "go",
  "markdown",
  "sql",
  "yaml",
  "plaintext",
]

export const getLanguageFromExtension = (filename) => {
  const ext = filename.split(".").pop().toLowerCase()
  switch (ext) {
    case "js":
    case "jsx":
      return "javascript"
    case "ts":
    case "tsx":
      return "typescript"
    case "html":
    case "htm":
      return "html"
    case "css":
      return "css"
    case "json":
      return "json"
    case "py":
    case "pyw":
      return "python"
    case "cpp":
    case "cc":
    case "h":
    case "hpp":
      return "cpp"
    case "c":
      return "c"
    case "java":
      return "java"
    case "cs":
      return "csharp"
    case "rs":
      return "rust"
    case "go":
      return "go"
    case "md":
    case "markdown":
      return "markdown"
    case "sql":
      return "sql"
    case "yaml":
    case "yml":
      return "yaml"
    case "xml":
      return "xml"
    default:
      return "plaintext"
  }
}
