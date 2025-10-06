"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
function replaceWordPreservingCase(text, oldWord, newWord) {
    const escaped = oldWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    return text.replace(regex, (match) => {
        if (match === match.toUpperCase())
            return newWord.toUpperCase();
        if (match === match.toLowerCase())
            return newWord.toLowerCase();
        if (match[0] === match[0].toUpperCase() && match.slice(1) === match.slice(1).toLowerCase())
            return newWord.charAt(0).toUpperCase() + newWord.slice(1).toLowerCase();
        let res = '';
        for (let i = 0; i < Math.min(match.length, newWord.length); i++) {
            res += match[i] === match[i].toUpperCase() ? newWord[i].toUpperCase() : newWord[i].toLowerCase();
        }
        if (newWord.length > match.length)
            res += newWord.slice(match.length).toLowerCase();
        return res;
    });
}
function activate(context) {
    let disposable = vscode.commands.registerCommand('extension.smartReplace', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor)
            return;
        const oldWord = await vscode.window.showInputBox({ prompt: 'Palabra a reemplazar (ej: season)' });
        if (!oldWord)
            return;
        const newWord = await vscode.window.showInputBox({ prompt: 'Nueva palabra (ej: department)' });
        if (!newWord)
            return;
        const document = editor.document;
        const fullText = document.getText();
        const newText = replaceWordPreservingCase(fullText, oldWord.trim(), newWord.trim());
        if (fullText !== newText) {
            await editor.edit(editBuilder => {
                const fullRange = new vscode.Range(document.positionAt(0), document.positionAt(fullText.length));
                editBuilder.replace(fullRange, newText);
            });
            vscode.window.showInformationMessage(`✅ Reemplazado "${oldWord}" → "${newWord}" respetando mayúsculas.`);
        }
        else {
            vscode.window.showWarningMessage('⚠️ No se encontraron coincidencias.');
        }
    });
    context.subscriptions.push(disposable);
}
function deactivate() { }
//# sourceMappingURL=extension.js.map