<script>
    import { gameState, gameControls } from '../stores.js';
    import { fly } from 'svelte/transition';
</script>

<header class="glass-panel" in:fly={{ y: -50, duration: 500 }}>
    <div class="logo">
        <div class="globe-icon">
            <i class="fas fa-globe-americas"></i>
        </div>
        <h1>GeoQuest</h1>
    </div>
    <div class="stats">
        <div class="stat correct" title="Correct Answers">
            <i class="fas fa-check-circle"></i>
            <span id="correct-count">{$gameState.correct}</span>
        </div>
        <div class="stat incorrect" title="Incorrect Answers">
            <i class="fas fa-times-circle"></i>
            <span id="incorrect-count">{$gameState.incorrect}</span>
        </div>
        <div class="stat progress" title="Total Progress">
            <div class="progress-bar">
                <div class="progress-fill" style="width: {($gameState.totalQuestions > 0 ? ($gameState.correct + $gameState.incorrect) / $gameState.totalQuestions * 100 : 0)}%"></div>
            </div>
            <span id="progress">{$gameState.correct + $gameState.incorrect} / {$gameState.totalQuestions}</span>
        </div>
    </div>
    <button class="menu-button glass-panel" on:click={() => gameControls.update(controls => ({ ...controls, showModal: true }))}>
        <i class="fas fa-bars"></i>
        <span>Menu</span>
    </button>
</header>

<style>
    header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 24px;
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 1000;
        border-top: none;
        border-left: none;
        border-right: none;
        border-radius: 0 0 16px 16px;
    }

    .logo {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .globe-icon {
        background: linear-gradient(135deg, var(--highlight-color), #f59e0b);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        color: var(--highlight-color); /* fallback */
        font-size: 28px;
        filter: drop-shadow(0 2px 4px rgba(250, 204, 21, 0.3));
    }

    .logo h1 {
        font-size: 24px;
        margin: 0;
        font-weight: 700;
        letter-spacing: -0.5px;
        background: linear-gradient(to right, #fff, #cbd5e1);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        color: white; /* fallback */
    }

    .stats {
        display: flex;
        gap: 24px;
        align-items: center;
        background: rgba(0,0,0,0.2);
        padding: 8px 16px;
        border-radius: 20px;
        border: 1px solid rgba(255,255,255,0.05);
    }

    .stat {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 16px;
        font-weight: 600;
    }

    .correct {
        color: var(--success-color);
    }

    .incorrect {
        color: var(--error-color);
    }

    .progress {
        color: var(--highlight-color);
        gap: 12px;
    }
    
    .progress-bar {
        width: 100px;
        height: 6px;
        background: rgba(255,255,255,0.1);
        border-radius: 3px;
        overflow: hidden;
    }
    
    .progress-fill {
        height: 100%;
        background: var(--highlight-color);
        border-radius: 3px;
        transition: width 0.3s ease;
    }
    
    .menu-button {
        color: var(--text-color);
        padding: 8px 16px;
        cursor: pointer;
        border-radius: 20px;
        display: flex;
        align-items: center;
        gap: 8px;
        transition: all 0.3s ease;
        font-weight: 500;
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .menu-button:hover {
        background-color: rgba(255, 255, 255, 0.15);
        transform: translateY(-2px);
    }
    
    .menu-button:active {
        transform: translateY(0);
    }
</style>