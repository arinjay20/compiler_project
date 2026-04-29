document.addEventListener('DOMContentLoaded', () => {
    const compileBtn = document.getElementById('compileBtn');
    const codeInput = document.getElementById('codeInput');
    const lineNumbers = document.querySelector('.line-numbers');
    
    // UI Elements
    const emptyState = document.getElementById('emptyState');
    const resultsSection = document.getElementById('resultsSection');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.phase-tab-content');
    
    // Output blocks
    const tokensOut = document.getElementById('tokensOut');
    const tacOut = document.getElementById('tacOut');
    const originalTacOut = document.getElementById('originalTacOut');
    const optimizedOut = document.getElementById('optimizedOut');
    const symbolsOut = document.getElementById('symbolsOut');

    // Line Numbers Logic
    const updateLineNumbers = () => {
        const lines = codeInput.value.split('\n');
        lineNumbers.innerHTML = lines.map((_, i) => `<div>${i + 1}</div>`).join('');
    };
    
    codeInput.addEventListener('input', updateLineNumbers);
    updateLineNumbers();

    // Tab Switching Logic
    const switchTab = (tabId) => {
        tabBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabId);
        });
        tabContents.forEach(content => {
            content.classList.toggle('active', content.id === tabId);
        });
    };

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Allow tab insertion in textarea
    codeInput.addEventListener('keydown', function(e) {
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = this.selectionStart;
            const end = this.selectionEnd;
            this.value = this.value.substring(0, start) + "    " + this.value.substring(end);
            this.selectionStart = this.selectionEnd = start + 4;
            updateLineNumbers();
        }
    });

    const resetPipeline = () => {
        emptyState.style.display = 'none';
        tabContents.forEach(content => content.classList.remove('has-data'));
    };

    const activatePhase = async (num, delay = 500) => {
        return new Promise(resolve => {
            setTimeout(() => {
                const tabId = `phase${num}`;
                const content = document.getElementById(tabId);
                content.classList.add('has-data');
                switchTab(tabId);
                resolve();
            }, delay);
        });
    };

    compileBtn.addEventListener('click', async () => {
        const code = codeInput.value;
        if (!code.trim()) {
            alert('Please enter some C code to compile.');
            return;
        }

        compileBtn.textContent = '🚀 Executing...';
        compileBtn.disabled = true;
        resetPipeline();

        try {
            const response = await fetch('/api/compile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code })
            });

            if (!response.ok) throw new Error(`HTTP error!`);
            const data = await response.json();

            // Populate Static Data
            if (data.tokens) {
                const validTokens = data.tokens.split('\n').filter(l => l.trim());
                tokensOut.textContent = `[ ${validTokens.length} Tokens Found ]\n\n${data.tokens}`;
            }
            symbolsOut.textContent = data.symbolTable || 'No symbols found.';
            tacOut.textContent = data.tac || 'No TAC generated.';
            originalTacOut.textContent = data.tac || 'No TAC generated.';
            optimizedOut.textContent = "Initializing Optimizer...";

            // Execute Sequential Pipeline Animation
            await activatePhase(1, 400);
            await activatePhase(2, 1000);
            await activatePhase(3, 1000);

            // Animate through optimization steps
            if (data.optimizedSteps && data.optimizedSteps.length > 0) {
                await new Promise(r => setTimeout(r, 500));
                
                let logEntries = [];
                const renderLogs = () => {
                    let html = `<div id="logContainer" style="width:280px; margin-left:20px; border-left: 1px dashed rgba(255,255,255,0.1); padding-left:1rem;">
                        <h4 style="color:var(--text-secondary); margin-bottom: 1rem; font-size:0.7rem; text-transform:uppercase; letter-spacing:1px;">Transformation Logs</h4>`;
                    logEntries.forEach(entry => {
                        const tagClass = entry.type === 'Folding' ? 'tag-folding' : (entry.type === 'Motion' ? 'tag-licm' : 'tag-dce');
                        html += `<div class="trash-card">
                            <div style="color:${entry.color || 'var(--text-primary)'}; font-size:0.8rem; font-family:'Fira Code', monospace;">${entry.msg}</div>
                            <div class="log-algo-tag ${tagClass}">${entry.type}</div>
                        </div>`;
                    });
                    html += `</div>`;
                    return html;
                };

                for (let i = 0; i < data.optimizedSteps.length; i++) {
                    const step = data.optimizedSteps[i];
                    
                    // Extract highlighted lines dynamically
                    let affectedText = "";
                    if (step.highlights && step.highlights.length > 0) {
                        const lines = step.code.split('\n');
                        affectedText = step.highlights.map(idx => lines[idx].replace(/^(L\d+:|\d+\.)\s*/, '').trim()).join('<br>');
                    }

                    // Update Logs with exact code
                    if (i === 1 && !logEntries.some(e => e.type === "Folding")) {
                        logEntries.push({ msg: `Evaluated:<br><strong style="font-size:0.85rem; opacity:0.9;">${affectedText}</strong>`, type: "Folding", color: "#60a5fa" });
                    }
                    if (i === 2 && !logEntries.some(e => e.type === "Motion")) {
                        logEntries.push({ msg: `Hoisted:<br><strong style="font-size:0.85rem; opacity:0.9;">${affectedText}</strong>`, type: "Motion", color: "#10b981" });
                    }
                    if (i === 3 && !logEntries.some(e => e.type === "DCE")) {
                        logEntries.push({ msg: `Eliminated:<br><strong style="font-size:0.85rem; text-decoration:line-through; opacity:0.7;">${affectedText}</strong>`, type: "DCE", color: "#ef4444" });
                    }
                    if (i === 4 && !logEntries.some(e => e.type === "Cleanup")) {
                        logEntries.push({ msg: "Dead code successfully removed.", type: "Cleanup", color: "#a78bfa" });
                    }

                    // Format code with highlights - ensuring visible display
                    const highlightedCode = step.code.split('\n').map((line, idx) => {
                        const isHighlighted = step.highlights && step.highlights.includes(idx);
                        if (isHighlighted) {
                            const typeClass = i === 1 ? 'highlight-folding' : (i === 2 ? 'highlight-motion' : (i === 3 ? 'highlight-dce' : ''));
                            return `<div class="${typeClass}" style="display:block; width:100%; min-height:1.2rem;">${line}</div>`;
                        }
                        return `<div style="display:block; min-height:1.2rem;">${line}</div>`;
                    }).join('');

                    optimizedOut.innerHTML = `
                        <div style="color:var(--primary-color); font-weight:700; margin-bottom:0.75rem; font-size:0.9rem;">${step.desc}</div>
                        <div style="display:flex; align-items: flex-start;">
                            <div class="code-display" style="flex:1; white-space:pre; font-size:0.9rem; line-height:1.6; border: 1px solid rgba(255,255,255,0.1); background: #0b0e14; padding:1rem; border-radius:8px;">${highlightedCode}</div>
                            ${renderLogs()}
                        </div>`;
                    
                    await new Promise(r => setTimeout(r, 1500));
                }
            }

        } catch (error) {
            console.error('Compilation failed:', error);
            emptyState.style.display = 'block';
            emptyState.innerHTML = `<div class="empty-icon">⚠️</div><h3>Connection Error</h3><p>Ensure the server is running on port 3000.</p>`;
        } finally {
            compileBtn.textContent = 'Start Compilation Pipeline';
            compileBtn.disabled = false;
        }
    });
});
