<script>
    import Header from '../lib/Header.svelte';
    import Map from '../lib/Map.svelte';
    import Toolbar from '../lib/Toolbar.svelte';
    import Modal from '../lib/Modal.svelte';
    import { gameState, gameControls } from '../stores.js';
    import { onMount, onDestroy } from 'svelte';
    import { fade } from 'svelte/transition';
    
    let mapComponent;
    let timerDisplay = '00:00';
    let timerInterval;

    onMount(() => {
        timerInterval = setInterval(() => {
            if ($gameState.startTime && !$gameControls.showModal) {
                const elapsed = Math.floor((Date.now() - $gameState.startTime) / 1000);
                const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
                const seconds = (elapsed % 60).toString().padStart(2, '0');
                timerDisplay = `${minutes}:${seconds}`;
            }
        }, 1000);
    });

    onDestroy(() => {
        if (timerInterval) {
            clearInterval(timerInterval);
        }
    });

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    }
</script>

<svelte:head>
    <title>GeoQuest</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
</svelte:head>

<div class="app-container">
    <Header />

    <main>
        <Map bind:this={mapComponent} />
    </main>

    <Toolbar {mapComponent} />

    {#if $gameControls.showModal}
        <div transition:fade={{ duration: 300 }} style="position: absolute; width: 100%; height: 100%; top: 0; left: 0; z-index: 2000;">
            <Modal />
        </div>
    {/if}

    <button class="fullscreen-button glass-panel" on:click={toggleFullscreen} aria-label="Toggle fullscreen">
        <i class="fas fa-expand"></i>
    </button>

    <div class="time-display glass-panel">
        Time: <span>{timerDisplay}</span>
    </div>
</div>

<style>
    .app-container {
        display: flex;
        flex-direction: column;
        height: 100vh;
        position: relative;
    }

    main {
        position: relative;
        flex: 1;
        overflow: hidden;
    }

    .fullscreen-button {
        position: fixed;
        bottom: 24px;
        right: 24px;
        color: white;
        width: 48px;
        height: 48px;
        font-size: 18px;
        cursor: pointer;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
        transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .fullscreen-button:hover {
        transform: scale(1.1) rotate(5deg);
        background-color: rgba(255, 255, 255, 0.15);
        border-color: rgba(255, 255, 255, 0.3);
    }
    
    .fullscreen-button:active {
        transform: scale(0.95);
    }

    .time-display {
        position: fixed;
        bottom: 24px;
        left: 24px;
        color: white;
        padding: 10px 20px;
        border-radius: 24px;
        z-index: 1000;
        font-weight: 500;
        font-size: 16px;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(255, 255, 255, 0.1);
    }
    
    .time-display span {
        color: var(--highlight-color);
        font-weight: 700;
        margin-left: 6px;
        font-variant-numeric: tabular-nums;
    }
</style>