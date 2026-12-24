const ts = require("typescript");
module.exports = source => ts.transpileModule(source, {compilerOptions:{
  jsx:ts.JsxEmit.ReactJSX, target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.ESNext
}}).outputText;
