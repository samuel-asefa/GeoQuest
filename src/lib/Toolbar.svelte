<script>
    import { gameState } from '../stores.js';
    import { fly } from 'svelte/transition';

    export let mapComponent;

    function resetView() {
        if (mapComponent && mapComponent.resetView) {
            mapComponent.resetView();
        }
    }

    function toggleLabels() {
        gameState.update(state => ({...state, showLabels: !state.showLabels}));
    }

    function giveHint() {
        if (mapComponent && mapComponent.giveHint) {
            mapComponent.giveHint();
        }
    }

    function skipQuestion() {
        if (mapComponent && mapComponent.skip) {
            mapComponent.skip();
            if (mapComponent.updateMap) {
                setTimeout(() => {
                    mapComponent.updateMap();
                }, 100);
            }
        }
    }
</script>

<div class="toolbar-container" in:fly={{ y: 50, duration: 500, delay: 200 }}>
    <div class="toolbar glass-panel">
        <div class="tooltip-container">
            <button id="reset-view" class="tool-btn" on:click={resetView}>
                <i class="fas fa-compress-arrows-alt"></i>
            </button>
            <span class="tooltip">Reset View</span>
        </div>
        
        <div class="tooltip-container">
            <button id="hint" class="tool-btn" on:click={giveHint} disabled={$gameState.hintUsed}>
                <i class="fas fa-lightbulb"></i>
            </button>
            <span class="tooltip">Hint Layer</span>
        </div>
        
        <div class="divider"></div>
        
        <div class="tooltip-container">
            <button id="skip" class="tool-btn skip-btn" on:click={skipQuestion}>
                <i class="fas fa-forward"></i>
            </button>
            <span class="tooltip">Skip Question</span>
        </div>
    </div>
</div>

<style>
    .toolbar-container {
        position: fixed;
        bottom: 30px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1000;
    }

    .toolbar {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 8px;
        padding: 8px;
        border-radius: 30px;
    }

    .divider {
        width: 1px;
        height: 24px;
        background-color: rgba(255, 255, 255, 0.2);
        margin: 0 8px;
    }

    .tooltip-container {
        position: relative;
        display: flex;
        justify-content: center;
    }

    .tool-btn {
        background-color: transparent;
        border: none;
        color: var(--text-color);
        font-size: 18px;
        cursor: pointer;
        width: 48px;
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
    }

    .tool-btn:hover:not(:disabled) {
        background-color: rgba(255, 255, 255, 0.15);
        transform: scale(1.1);
    }
    
    .tool-btn:active:not(:disabled) {
        transform: scale(0.95);
    }
    
    .tool-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }

    .skip-btn {
        color: var(--error-color);
    }
    
    .skip-btn:hover {
        background-color: rgba(239, 68, 68, 0.2);
    }

    .tooltip {
        position: absolute;
        top: -40px;
        background-color: #1e293b;
        color: white;
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
        opacity: 0;
        visibility: hidden;
        transition: all 0.2s ease;
        border: 1px solid rgba(255, 255, 255, 0.1);
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        pointer-events: none;
    }

    .tooltip::after {
        content: '';
        position: absolute;
        bottom: -4px;
        left: 50%;
        transform: translateX(-50%) rotate(45deg);
        width: 8px;
        height: 8px;
        background-color: #1e293b;
        border-right: 1px solid rgba(255, 255, 255, 0.1);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .tooltip-container:hover .tooltip {
        opacity: 1;
        visibility: visible;
        top: -45px;
    }
</style>