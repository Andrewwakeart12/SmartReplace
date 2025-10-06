import * as vscode from 'vscode';

function replaceWordPreservingCase(text: string, oldWord: string, newWord: string): string {
    if (!oldWord) return text;

    const lowerOld = oldWord.toLowerCase();

    // Función para dividir un identificador en tokens (palabras individuales)
    function tokenize(id: string): { word: string; type: 'word' | 'sep' }[] {
        const tokens: { word: string; type: 'word' | 'sep' }[] = [];
        let i = 0;

        while (i < id.length) {
            if (id[i] === '_' || id[i] === '-') {
                tokens.push({ word: id[i], type: 'sep' });
                i++;
            } else if (/[a-zA-Z]/.test(id[i])) {
                let j = i + 1;
                while (j < id.length) {
                    // Corte en transición min->May (camelCase)
                    if (/[a-z]/.test(id[j - 1]) && /[A-Z]/.test(id[j])) break;
                    // Corte en transición MAY->MAY+min (XMLHttp)
                    if (j >= i + 2 && /[A-Z]/.test(id[j - 2]) && /[A-Z]/.test(id[j - 1]) && /[a-z]/.test(id[j])) break;
                    if (!/[a-zA-Z]/.test(id[j])) break;
                    j++;
                }
                tokens.push({ word: id.substring(i, j), type: 'word' });
                i = j;
            } else {
                i++; // Saltar números
            }
        }
        return tokens;
    }

    // Detectar el estilo del identificador original
    function detectStyle(tokens: { word: string; type: 'word' | 'sep' }[]): 'camel' | 'pascal' | 'snake' | 'screaming_snake' | 'kebab' | 'screaming_kebab' | 'unknown' {
        const seps = tokens.filter(t => t.type === 'sep').map(t => t.word);
        if (seps.length === 0) {
            // Sin separadores → camelCase o PascalCase
            if (tokens.length > 0 && tokens[0].word[0] === tokens[0].word[0].toLowerCase()) {
                return 'camel';
            }
            return 'pascal';
        }
        const allUnderscore = seps.every(s => s === '_');
        const allDash = seps.every(s => s === '-');
        const firstWord = tokens.find(t => t.type === 'word')?.word || '';
        if (allUnderscore) {
            return firstWord === firstWord.toUpperCase() ? 'screaming_snake' : 'snake';
        }
        if (allDash) {
            return firstWord === firstWord.toUpperCase() ? 'screaming_kebab' : 'kebab';
        }
        return 'unknown';
    }

    // Convertir una lista de palabras al estilo deseado
    function wordsToStyle(words: string[], style: string): string {
        switch (style) {
            case 'camel':
                return words[0].toLowerCase() + words.slice(1).map(w => 
                    w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
                ).join('');
            case 'pascal':
                return words.map(w => 
                    w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
                ).join('');
            case 'snake':
                return words.map(w => w.toLowerCase()).join('_');
            case 'screaming_snake':
                return words.map(w => w.toUpperCase()).join('_');
            case 'kebab':
                return words.map(w => w.toLowerCase()).join('-');
            case 'screaming_kebab':
                return words.map(w => w.toUpperCase()).join('-');
            default:
                return words.join('');
        }
    }

    // Procesar cada identificador
    return text.replace(/\b[a-zA-Z][a-zA-Z0-9_\-]*\b/g, (match) => {
        const lowerMatch = match.toLowerCase();
        // Evitar falsos positivos
        if (lowerMatch.includes('reason') || lowerMatch.includes('seasoning') || lowerMatch.includes('offseason')) {
            return match;
        }

        const tokens = tokenize(match);
        const style = detectStyle(tokens);

        // Extraer palabras originales (solo las de tipo 'word')
        const originalWords = tokens.filter(t => t.type === 'word').map(t => t.word);

        // Verificar si alguna palabra coincide con oldWord (con o sin 's' plural)
        let foundMatch = false;
        const newWords: string[] = [];

        for (let i = 0; i < originalWords.length; i++) {
            const word = originalWords[i];
            const lowerWord = word.toLowerCase();
            let isPlural = false;
            let baseWord = word;

            if (lowerWord === lowerOld) {
                foundMatch = true;
                // Reemplazar con newWord (tokenizado)
                const newTokens = tokenize(newWord).filter(t => t.type === 'word').map(t => t.word);
                newWords.push(...newTokens);
            } else if (lowerWord.endsWith('s') && lowerWord.length > 1) {
                const base = lowerWord.slice(0, -1);
                if (base === lowerOld) {
                    foundMatch = true;
                    isPlural = true;
                    baseWord = word.slice(0, -1);
                    const newTokens = tokenize(newWord).filter(t => t.type === 'word').map(t => t.word);
                    // Añadir 's' al último token
                    if (newTokens.length > 0) {
                        const last = newTokens[newTokens.length - 1];
                        if (baseWord === baseWord.toUpperCase()) {
                            newTokens[newTokens.length - 1] = last + 'S';
                        } else {
                            newTokens[newTokens.length - 1] = last + 's';
                        }
                    }
                    newWords.push(...newTokens);
                } else {
                    newWords.push(word);
                }
            } else {
                newWords.push(word);
            }
        }

        if (!foundMatch) {
            return match;
        }

        // Reconstruir según el estilo original
        return wordsToStyle(newWords, style);
    });
}

export function activate(context: vscode.ExtensionContext) {
    const disposable = vscode.commands.registerCommand('smart-replace.execute', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return;

        const oldWord = await vscode.window.showInputBox({ 
            prompt: 'Text to replace (e.g., season)', 
            placeHolder: 'Enter the base word to replace' 
        });
        if (!oldWord?.trim()) return;

        const newWord = await vscode.window.showInputBox({ 
            prompt: 'New text (e.g., zipcodeSeason)', 
            placeHolder: 'Enter the replacement phrase' 
        });
        if (!newWord?.trim()) return;

        const document = editor.document;
        const fullText = document.getText();
        const newText = replaceWordPreservingCase(fullText, oldWord.trim(), newWord.trim());

        if (fullText !== newText) {
            await editor.edit(editBuilder => {
                const fullRange = new vscode.Range(document.positionAt(0), document.positionAt(fullText.length));
                editBuilder.replace(fullRange, newText);
            });
            vscode.window.showInformationMessage(
                `✅ SmartReplace: "${oldWord}" → "${newWord}" with casing preserved.`
            );
        } else {
            vscode.window.showWarningMessage('⚠️ No matches found.');
        }
    });

    context.subscriptions.push(disposable);
}

export function deactivate() {}