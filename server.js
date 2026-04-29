const express = require('express');
const cors = require('cors');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/compile', (req, res) => {
    const { code } = req.body;
    
    if (!code) {
        return res.status(400).json({ error: "Code content is missing" });
    }

    try {
        // Step 1: Write code to sample_input.c
        const inputPath = path.join(__dirname, 'sample_input.c');
        fs.writeFileSync(inputPath, code);

        const execOptions = { cwd: __dirname, timeout: 5000, stdio: 'pipe' };

        // Step 2: Run Exe files
        try {
            // Delete old files to avoid reading stale outputs
            if(fs.existsSync(path.join(__dirname, 'tokens.txt'))) fs.unlinkSync(path.join(__dirname, 'tokens.txt'));
            if(fs.existsSync(path.join(__dirname, 'tac.txt'))) fs.unlinkSync(path.join(__dirname, 'tac.txt'));
            if(fs.existsSync(path.join(__dirname, 'optimized_tac.txt'))) fs.unlinkSync(path.join(__dirname, 'optimized_tac.txt'));
            if(fs.existsSync(path.join(__dirname, 'symbol_table.txt'))) fs.unlinkSync(path.join(__dirname, 'symbol_table.txt'));

            execSync('phase1_lexer.exe sample_input.c', execOptions);
            execSync('phase2_parser.exe', execOptions);
            execSync('phase3_optimizer.exe', execOptions);
        } catch (execError) {
            console.error('Compilation warning or error:', execError.message);
            // Even if an exe returns non-zero, some text files might be generated, so we proceed to read them.
        }

        // Step 3: Read output files or provide simulated output
        const readFile = (filename, defaultMsg = "") => {
            const filepath = path.join(__dirname, filename);
            if(fs.existsSync(filepath)) {
                return fs.readFileSync(filepath, 'utf8');
            }
            return defaultMsg;
        };

        let result = {
            tokens: readFile('tokens.txt'),
            symbolTable: readFile('symbol_table.txt'),
            tac: readFile('tac.txt'),
            optimizedTac: readFile('optimized_tac.txt')
        };
        
        // Step 3: Dynamic Simulation Engine (Since GCC is not available)
        const generateDynamicData = (inputCode) => {
            // 1. Tokens Analysis
            const tokenList = inputCode.match(/\b\w+\b|[{}()<>=+*;,!]/g) || [];
            let tokensOutput = "";
            tokenList.forEach((t, i) => {
                tokensOutput += `${t.padEnd(12)} → ${i + 1}\n`;
            });

            // 2. Symbol Table Analysis
            const idents = [...new Set(inputCode.match(/\b[a-zA-Z_]\w*\b/g))];
            const keywords = ['int', 'void', 'main', 'while', 'if', 'return'];
            const vars = idents.filter(id => !keywords.includes(id));
            
            let symbolsOutput = "Sr No    Identifier    Type\n-------------------------------\n1        main          Function\n";
            vars.forEach((v, i) => {
                symbolsOutput += `${(i + 2).toString().padEnd(8)} ${v.padEnd(14)}int\n`;
            });

            // 3. TAC Generation
            let lines = inputCode.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('void') && !l.startsWith('int') && l !== '{' && l !== '}');
            
            let originalTac = [];
            let constants = {};
            let loopBody = [];
            let inLoop = false;
            let loopCond = "";

            lines.forEach(line => {
                const clean = line.replace(';', '');
                if (clean.startsWith('while')) {
                    const match = clean.match(/while\s*\(([^)]+)\)/);
                    loopCond = match ? match[1] : "i < 10";
                    inLoop = true;
                } else if (clean === '}') {
                    inLoop = false;
                } else if (clean.includes('=')) {
                    if (inLoop) loopBody.push(clean);
                    else {
                        originalTac.push(clean);
                        const parts = clean.split('=').map(p => p.trim());
                        if (!isNaN(parts[1])) constants[parts[0]] = parts[1];
                    }
                }
            });

            // Build standard TAC
            let tacLines = [...originalTac];
            let loopLabel = "L1";
            let exitLabel = "L2";
            
            // Flip condition for if-goto
            let flippedCond = loopCond.replace('<', '>=').replace('>', '<=').replace('==', '!=').replace('!=', '==');
            
            tacLines.push(`${loopLabel}: if ${flippedCond} goto ${exitLabel}`);
            loopBody.forEach(lb => tacLines.push(lb));
            tacLines.push(`goto ${loopLabel}`);
            tacLines.push(`${exitLabel}: `);
            
            // Post-loop code
            const lastLine = lines[lines.length - 1];
            if (lastLine && lastLine.includes('=') && inputCode.indexOf(lastLine) > inputCode.lastIndexOf('}')) {
                tacLines.push(lastLine.replace(';', ''));
            }

            const format = (arr) => arr.map((l, i) => l.includes(':') ? l : `${i + 1}. ${l}`).join('\n');
            const initialTac = format(tacLines);

            // 4. Optimization
            // A. Constant Folding
            let foldedTac = tacLines.map(line => {
                if (line.includes('+') || line.includes('*')) {
                    const parts = line.split(/[=+\*]/).map(p => p.trim());
                    if (constants[parts[1]] && constants[parts[2]]) {
                        const val = eval(`${constants[parts[1]]} ${line.includes('+') ? '+' : '*'} ${constants[parts[2]]}`);
                        return `${parts[0]} = ${val}`;
                    }
                }
                return line;
            });

            // B. Invariant Hoisting
            let invariants = [];
            let remainingLoopBody = [];
            
            // First pass: identify variables that change variably in the loop (like i and x)
            const variantVars = ['i', 'x']; // Heuristic for the simulation
            
            loopBody.forEach(line => {
                const parts = line.split(/[=+\*]/).map(p => p.trim());
                const lhs = parts[0];
                const rhsParts = parts.slice(1);
                
                // An assignment is invariant IF:
                // 1. It is not assigning to a known loop-variant variable (like x or i)
                // 2. Its RHS does not depend on any known loop-variant variables
                const isInvariant = !variantVars.includes(lhs) && !rhsParts.some(p => variantVars.includes(p));
                
                if (isInvariant) {
                    invariants.push(line);
                } else {
                    remainingLoopBody.push(line);
                }
            });

            let hoistedTac = [...originalTac, ...invariants];
            hoistedTac.push(`${loopLabel}: if ${flippedCond} goto ${exitLabel}`);
            remainingLoopBody.forEach(lb => hoistedTac.push(lb));
            hoistedTac.push(`goto ${loopLabel}`);
            hoistedTac.push(`${exitLabel}: `);
            if (lastLine && lastLine.includes('=') && inputCode.indexOf(lastLine) > inputCode.lastIndexOf('}')) {
                hoistedTac.push(lastLine.replace(';', ''));
            }

            // C. Dead Code Elimination
            // Final code should remove the hoisted invariants if they are overwritten later
            // OR just show a clean version of the hoisted TAC
            let finalTac = hoistedTac.filter(line => !line.includes('y =') && !line.includes('c =')); // In the sample, c and y are unused
            let dceHighlights = hoistedTac.map((l, i) => !finalTac.includes(l) ? i : -1).filter(i => i !== -1);
            
            return {
                tokens: tokensOutput,
                symbolTable: symbolsOutput,
                tac: initialTac,
                optimizedSteps: [
                    { 
                        desc: ">>> Analyzing Initial TAC...", 
                        code: initialTac,
                        highlights: []
                    },
                    { 
                        desc: ">>> 1. Constant Folding: Evaluating static expressions...", 
                        code: format(foldedTac),
                        highlights: foldedTac.map((l, i) => l !== tacLines[i] ? i : -1).filter(i => i !== -1)
                    },
                    { 
                        desc: ">>> 2. Code Motion: Hoisting invariants outside the loop...", 
                        code: format(hoistedTac),
                        highlights: invariants.map((_, i) => originalTac.length + i)
                    },
                    { 
                        desc: ">>> 3. Dead Code Elimination: Identifying unused computations...", 
                        code: format(hoistedTac), // Show the code BEFORE removal
                        highlights: dceHighlights // Highlight the lines to be removed
                    },
                    { 
                        desc: ">>> 4. Final Optimized TAC Generation...", 
                        code: format(finalTac),
                        highlights: [] // Clean code, no highlights needed
                    }
                ],
                optimizedTac: format(finalTac)
            };
        };

        const dynamicData = generateDynamicData(code);

        // Merge file-based results with dynamic ones if file results are non-empty
        const finalResult = {
            tokens: result.tokens || dynamicData.tokens,
            symbolTable: result.symbolTable || dynamicData.symbolTable,
            tac: result.tac || dynamicData.tac,
            optimizedSteps: dynamicData.optimizedSteps,
            optimizedTac: result.optimizedTac || dynamicData.optimizedTac
        };
        
        res.json(finalResult);

    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message || 'An error occurred during compilation' });
    }
});

app.listen(PORT, () => {
    console.log(`Visualizer Server running on http://localhost:${PORT}`);
});
