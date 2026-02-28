<script>
    import { onMount, tick } from "svelte";
    import "leaflet/dist/leaflet.css";
    import { gameState } from "../stores.js";
    import { browser } from "$app/environment";
    import { fly, fade, scale } from "svelte/transition";
    import { backOut } from "svelte/easing";

    let mapElement;
    let map;
    let countriesGeoJSON;
    let countryLayers = {};
    let L;
    let isInitialized = false;

    // Feedback state
    let feedback = null;
    let tooltip = { visible: false, x: 0, y: 0, text: "" };

    $: if (
        $gameState.countries.length > 0 &&
        !$gameState.currentCountry &&
        isInitialized &&
        $gameState.startTime
    ) {
        nextQuestion();
    }

    onMount(async () => {
        if (!browser) return;

        L = (await import("leaflet")).default;

        map = L.map(mapElement, {
            center: [20, 0],
            zoom: 2.5,
            minZoom: 2,
            maxZoom: 6,
            zoomControl: false,
            attributionControl: false,
            maxBounds: [
                [-90, -180],
                [90, 180],
            ],
        });

        // Clean dark basemap without labels
        L.tileLayer(
            "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png",
            {
                attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
            },
        ).addTo(map);

        await fetchCountryData();
        isInitialized = true;

        return () => {
            if (map) map.remove();
        };
    });

    async function fetchCountryData() {
        try {
            const response = await fetch(
                "https://restcountries.com/v3.1/all?fields=name,cca3,flags,region,subregion,capital,latlng,population,area",
            );
            let data = await response.json();

            data = data.filter((c) => c.cca3 && c.name.common);

            const countries = data.map((country) => ({
                id: country.cca3,
                name: country.name.common,
                capital:
                    country.capital && country.capital.length
                        ? country.capital[0]
                        : "No Capital",
                region: country.region,
                flag: country.flags.svg,
                flagAlt: country.flags.alt || `Flag of ${country.name.common}`,
            }));

            const geoResponse = await fetch(
                "https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson",
            );
            countriesGeoJSON = await geoResponse.json();

            gameState.update((state) => ({ ...state, countries }));

            addCountriesToMap();

            if (countries.length > 0 && $gameState.startTime) {
                nextQuestion();
            }
        } catch (error) {
            console.error("Error fetching country data:", error);
        }
    }

    function getDefaultStyle() {
        return {
            fillColor: "#334155", // Slate 700
            weight: 1,
            opacity: 1,
            color: "#0f172a", // Slate 900
            fillOpacity: 0.8,
            className: "country-path",
        };
    }

    function addCountriesToMap() {
        if (!L || !map) return;

        L.geoJSON(countriesGeoJSON, {
            style: () => getDefaultStyle(),
            onEachFeature: (feature, layer) => {
                const countryCode = feature.id;
                countryLayers[countryCode] = layer;

                layer.on({
                    mouseover: (e) => {
                        const country = $gameState.countries.find(
                            (c) => c.id === countryCode,
                        );
                        if (country && !feedback) {
                            tooltip = {
                                visible: true,
                                x: e.originalEvent.pageX,
                                y: e.originalEvent.pageY,
                                text: country.name,
                            };
                        }
                        if (!feedback) {
                            layer.setStyle({
                                fillOpacity: 1,
                                weight: 2,
                                color: "#facc15",
                            });
                            layer.bringToFront();
                        }
                    },
                    mouseout: () => {
                        tooltip.visible = false;
                        if (!feedback) {
                            layer.setStyle(getDefaultStyle());
                        }
                    },
                    mousemove: (e) => {
                        tooltip.x = e.originalEvent.pageX;
                        tooltip.y = e.originalEvent.pageY;
                    },
                    click: () => {
                        if (!feedback) {
                            checkAnswer(countryCode, feature);
                        }
                    },
                });
            },
        }).addTo(map);
    }

    function checkAnswer(selectedCountryId, feature) {
        if (!$gameState.currentCountry || feedback) return;

        tooltip.visible = false;

        if (selectedCountryId === $gameState.currentCountry.id) {
            gameState.update((state) => ({
                ...state,
                correct: state.correct + 1,
                totalQuestions: state.totalQuestions + 1,
            }));

            const layer = countryLayers[selectedCountryId];
            if (layer) {
                layer.setStyle({
                    fillColor: "#22c55e",
                    fillOpacity: 0.9,
                    color: "#fff",
                    weight: 2,
                });
                layer.bringToFront();
            }

            feedback = { isCorrect: true, message: "Excellent!" };

            setTimeout(() => {
                feedback = null;
                nextQuestion();
                updateMap();
            }, 1200);
        } else {
            gameState.update((state) => ({
                ...state,
                incorrect: state.incorrect + 1,
                totalQuestions: state.totalQuestions + 1,
            }));

            const clickedLayer = countryLayers[selectedCountryId];
            const correctLayer = countryLayers[$gameState.currentCountry.id];

            if (clickedLayer) {
                clickedLayer.setStyle({
                    fillColor: "#ef4444",
                    fillOpacity: 0.9,
                    color: "#fff",
                    weight: 2,
                });
            }

            if (correctLayer) {
                correctLayer.setStyle({
                    fillColor: "#22c55e",
                    fillOpacity: 0.9,
                    color: "#fff",
                    weight: 2,
                });
                correctLayer.bringToFront();

                const bounds = correctLayer.getBounds();
                map.flyToBounds(bounds, { maxZoom: 4, duration: 1 });
            }

            feedback = {
                isCorrect: false,
                message: `It was ${$gameState.currentCountry.name}`,
            };

            setTimeout(() => {
                feedback = null;
                updateMap();
                map.setView([20, 0], 2.5, { animate: true, duration: 0.5 });
            }, 2500);
        }
    }

    function nextQuestion() {
        if ($gameState.countries.length === 0) return;

        const availableCountries = $gameState.countries.filter(
            (c) => countryLayers[c.id],
        );

        if (availableCountries.length > 0) {
            let pool = availableCountries;
            const randomIndex = Math.floor(Math.random() * pool.length);
            const currentCountry = pool[randomIndex];

            gameState.update((state) => ({
                ...state,
                currentCountry,
                hintUsed: false,
            }));
        }
    }

    export function updateMap() {
        Object.values(countryLayers).forEach((layer) => {
            layer.setStyle(getDefaultStyle());
        });
    }

    export function resetView() {
        if (map) {
            map.flyTo([20, 0], 2.5, { duration: 1 });
        }
    }

    export function giveHint() {
        if (!$gameState.currentCountry || $gameState.hintUsed || feedback)
            return;

        const layer = countryLayers[$gameState.currentCountry.id];
        if (layer) {
            layer.setStyle({
                fillColor: "#facc15",
                fillOpacity: 0.5,
                weight: 2,
                color: "#facc15",
            });
            gameState.update((state) => ({ ...state, hintUsed: true }));

            setTimeout(() => {
                if (!feedback) updateMap();
            }, 1000);
        }
    }

    export function skip() {
        if (feedback || !$gameState.currentCountry) return;
        gameState.update((state) => ({
            ...state,
            incorrect: state.incorrect + 1,
            totalQuestions: state.totalQuestions + 1,
        }));

        const layer = countryLayers[$gameState.currentCountry.id];
        if (layer) {
            layer.setStyle({
                fillColor: "#22c55e",
                fillOpacity: 0.9,
                weight: 2,
                color: "#fff",
            });
            layer.bringToFront();
            map.flyToBounds(layer.getBounds(), { maxZoom: 4, duration: 0.5 });

            feedback = {
                isCorrect: false,
                message: `Skipped: ${$gameState.currentCountry.name}`,
            };

            setTimeout(() => {
                feedback = null;
                nextQuestion();
                updateMap();
                map.setView([20, 0], 2.5, { animate: true, duration: 0.5 });
            }, 2000);
        } else {
            nextQuestion();
        }
    }
</script>

<div id="map" bind:this={mapElement}></div>

{#if typeof document !== "undefined" && $gameState.currentCountry && !feedback}
    <div class="target-country-container" in:fly={{ y: -20, duration: 400 }}>
        <div class="target-country glass-panel">
            <span class="prompt-label">Find:</span>

            <div class="prompt-content">
                {#if $gameState.gameMode === "flags"}
                    <div class="country-flag">
                        <img
                            class="flag"
                            src={$gameState.currentCountry.flag}
                            alt={$gameState.currentCountry.flagAlt}
                        />
                    </div>
                {:else if $gameState.gameMode === "capitals"}
                    <span class="country-name">
                        Country with capital <br /><strong
                            class="highlight-text"
                            >{$gameState.currentCountry.capital}</strong
                        >
                    </span>
                {:else if $gameState.gameMode === "regions"}
                    <span class="country-name">
                        <strong class="highlight-text"
                            >{$gameState.currentCountry.name}</strong
                        ><br />
                        <small style="color: var(--neutral-color)"
                            >Region: {$gameState.currentCountry.region ||
                                "Unknown"}</small
                        >
                    </span>
                {:else}
                    <span class="country-name">
                        <strong class="highlight-text"
                            >{$gameState.currentCountry.name}</strong
                        >
                    </span>
                {/if}
            </div>
        </div>
    </div>
{/if}

{#if tooltip.visible}
    <div
        class="country-tooltip glass-panel"
        style="left: {tooltip.x + 15}px; top: {tooltip.y + 15}px;"
    >
        {tooltip.text}
    </div>
{/if}

{#if feedback}
    <div class="feedback-overlay">
        <div
            class="feedback-card glass-panel {feedback.isCorrect
                ? 'correct'
                : 'incorrect'}"
            in:scale={{ duration: 400, start: 0.8, easing: backOut }}
            out:fade={{ duration: 200 }}
        >
            <div
                class="feedback-icon"
                style="background-color: {feedback.isCorrect
                    ? 'rgba(34, 197, 94, 0.2)'
                    : 'rgba(239, 68, 68, 0.2)'}; color: {feedback.isCorrect
                    ? '#22c55e'
                    : '#ef4444'};"
            >
                {#if feedback.isCorrect}
                    <i class="fas fa-check"></i>
                {:else}
                    <i class="fas fa-times"></i>
                {/if}
            </div>
            <h2>{feedback.message}</h2>
        </div>
    </div>
{/if}

<style>
    #map {
        width: 100%;
        height: 100%;
        background-color: var(--bg-color);
        cursor: crosshair;
    }

    :global(.country-path) {
        transition:
            fill 0.2s,
            fill-opacity 0.2s,
            stroke 0.2s,
            stroke-width 0.2s;
        cursor: pointer;
        outline: none;
    }

    .target-country-container {
        position: absolute;
        top: 80px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1000;
        pointer-events: none;
    }

    .target-country {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 12px 24px;
        border-radius: 100px; /* pill shape */
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
    }

    .prompt-label {
        color: var(--neutral-color);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 1px;
        font-size: 14px;
    }

    .prompt-content {
        display: flex;
        align-items: center;
    }

    .country-flag {
        display: flex;
        align-items: center;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
        border-radius: 4px;
        overflow: hidden;
    }

    .flag {
        width: 48px;
        height: 32px;
        object-fit: cover;
    }

    .country-name {
        font-size: 18px;
        line-height: 1.2;
    }

    .highlight-text {
        color: var(--highlight-color);
        font-size: 22px;
        font-weight: 700;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
    }

    .country-tooltip {
        position: fixed;
        padding: 8px 12px;
        border-radius: 8px;
        z-index: 1500;
        pointer-events: none;
        font-size: 14px;
        font-weight: 600;
        color: white;
        white-space: nowrap;
        box-shadow: 0 4px 10px rgba(0, 0, 0, 0.4);
        border-color: rgba(255, 255, 255, 0.1);
    }

    .feedback-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 2000;
        pointer-events: none;
    }

    .feedback-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        padding: 30px 40px;
        border-radius: 20px;
        text-align: center;
        box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
        border: 2px solid rgba(255, 255, 255, 0.1);
    }

    .feedback-card.correct {
        background: linear-gradient(
            135deg,
            rgba(34, 197, 94, 0.2),
            rgba(30, 41, 59, 0.9)
        );
        border-color: rgba(34, 197, 94, 0.3);
    }

    .feedback-card.incorrect {
        background: linear-gradient(
            135deg,
            rgba(239, 68, 68, 0.2),
            rgba(30, 41, 59, 0.9)
        );
        border-color: rgba(239, 68, 68, 0.3);
    }

    .feedback-icon {
        width: 64px;
        height: 64px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 32px;
    }

    .feedback-card h2 {
        font-size: 28px;
        font-weight: 700;
        margin: 0;
        color: white;
    }
</style>
