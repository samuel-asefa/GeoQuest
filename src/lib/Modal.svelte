<script>
    import { gameState, gameControls } from '../stores.js';
    import { scale, fly } from 'svelte/transition';
    import { quintOut } from 'svelte/easing';

    function startGame(mode) {
        gameState.update(state => ({
            ...state,
            gameMode: mode,
            correct: 0,
            incorrect: 0,
            totalQuestions: 0,
            hintUsed: false,
            startTime: Date.now(),
            currentCountry: null
        }));
        gameControls.update(controls => ({ ...controls, showModal: false }));
    }
    
    const modes = [
        { id: 'countries', title: 'Find Countries', desc: 'Locate the highlighted country on the map.', icon: 'fas fa-map-marker-alt', color: '#3b82f6' },
        { id: 'capitals', title: 'Capital Cities', desc: 'Find the country where the capital city is located.', icon: 'fas fa-city', color: '#8b5cf6' },
        { id: 'flags', title: 'Flag Challenge', desc: 'Match flags to their countries.', icon: 'fas fa-flag', color: '#facc15' },
        { id: 'regions', title: 'Region Master', desc: 'Identify countries by their region.', icon: 'fas fa-globe-africa', color: '#10b981' }
    ];
</script>

<div id="modal-backdrop" class="glass-panel" style="border-radius: 0; box-shadow: none;">
    <div class="modal-content glass-panel" in:scale={{ duration: 400, start: 0.9, easing: quintOut }}>
        <div class="modal-header">
            <div class="header-title">
                <i class="fas fa-globe-americas" style="color: var(--highlight-color); font-size: 28px;"></i>
                <h2>GeoQuest</h2>
            </div>
            <button class="close-modal" on:click={() => gameControls.update(controls => ({...controls, showModal: false}))}>
                <i class="fas fa-times"></i>
            </button>
        </div>
        
        <p class="subtitle">Test your geography knowledge! Embark on a global adventure and master the map.</p>
        
        <div class="game-modes">
            {#each modes as mode, i}
                <button 
                    class="game-mode-card glass-panel" 
                    on:click={() => startGame(mode.id)}
                    in:fly={{ y: 20, duration: 400, delay: 100 + i * 100 }}
                >
                    <div class="card-icon" style="background-color: {mode.color}20; color: {mode.color};">
                        <i class="{mode.icon}"></i>
                    </div>
                    <h3>{mode.title}</h3>
                    <p>{mode.desc}</p>
                </button>
            {/each}
        </div>
    </div>
</div>

<style>
    #modal-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(15, 23, 42, 0.85); /* Darker backdrop */
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 2000;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
    }

    .modal-content {
        padding: 40px;
        border-radius: 24px;
        width: 800px;
        max-width: 95%;
        border: 1px solid rgba(255, 255, 255, 0.15);
        background: linear-gradient(145deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
    }

    .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
    }

    .header-title {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .modal-header h2 {
        color: white;
        font-size: 32px;
        font-weight: 800;
        letter-spacing: -1px;
    }

    .subtitle {
        color: var(--neutral-color);
        font-size: 16px;
        margin-bottom: 32px;
        line-height: 1.5;
        max-width: 600px;
    }

    .close-modal {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--neutral-color);
        width: 40px;
        height: 40px;
        border-radius: 50%;
        font-size: 18px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
    }
    
    .close-modal:hover {
        background: rgba(255, 255, 255, 0.1);
        color: white;
        transform: rotate(90deg);
    }

    .game-modes {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 20px;
    }

    .game-mode-card {
        padding: 24px;
        border-radius: 16px;
        cursor: pointer;
        text-align: left;
        transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
        border: 1px solid rgba(255, 255, 255, 0.05);
        background: rgba(255, 255, 255, 0.03);
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .game-mode-card:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.2);
        transform: translateY(-4px);
        box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
    }

    .card-icon {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
        margin-bottom: 8px;
    }

    .game-mode-card h3 {
        color: white;
        font-size: 20px;
        font-weight: 600;
    }

    .game-mode-card p {
        font-size: 14px;
        color: var(--neutral-color);
        line-height: 1.5;
    }
    
    @media (max-width: 600px) {
        .game-modes {
            grid-template-columns: 1fr;
        }
    }
</style>