/**
 * main.js - slim bootstrap after refactor
 *
 * Tombstones below indicate where large blocks were moved:
 *  - // removed: large asset & game logic moved to /engine/game.js
 *  - // removed: UI rendering moved to /engine/ui.js
 *
 * This file's responsibility is now minimal: initialize the engine and hand over to engine/game.js
 */

import { initializeEngine } from './engine/loader.js';
import * as Game from './engine/game.js';
import * as UI from './engine/ui.js';

(async function boot() {
  const canvas = document.getElementById('gameCanvas');
  await initializeEngine(canvas);

  // Initialize game systems (assets, DB hooks, input wiring) now housed in engine/game.js
  if (typeof Game.initialize === 'function') {
    await Game.initialize({ canvas, ctx: window.ctx });
  } else {
    console.warn('Game.initialize missing - engine/game.js may not be loaded correctly.');
  }

  // Start the main loop handled by engine/game.js
  if (typeof Game.start === 'function') {
    Game.start();
  } else {
    console.warn('Game.start missing - cannot start game loop.');
  }
})();

// Tombstone markers (for developer reference):
// removed huge monolithic game logic: asset preloads, constants, input handling, rendering, physics,
// editor, menus, DB sync, etc. => moved to /engine/game.js and /engine/ui.js

const LEVEL_2_DATA = [];

// Attempt to load /ChipTune.txt and parse it as JSON. If it fails, LEVEL_2_DATA remains an empty array.
(async function loadFirstMainLevel() {
    try {
        // load the ChipTune level data bundled with the project
        const resp = await fetch('/ChipTune.txt', { cache: "no-store" });
        if (!resp.ok) throw new Error('Failed to fetch ChipTune.txt');
        const text = await resp.text();
        // The file may be either a raw array (old format) or an object with { objects: [...] }.
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
        if (Array.isArray(parsed)) {
            // older plain-array format -> use directly
            LEVEL_2_DATA.splice(0, LEVEL_2_DATA.length, ...parsed);
        } else if (parsed && Array.isArray(parsed.objects)) {
            LEVEL_2_DATA.splice(0, LEVEL_2_DATA.length, ...parsed.objects);
        } else {
            console.warn('ChipTune.txt parsed but did not contain a valid objects array; leaving level empty.');
        }
    } catch (err) {
        console.warn('Could not load ChipTune.txt for LEVEL_2_DATA:', err);
    }
})();
const LEVEL_3_DATA = [];

// Load second main level data from /level2.txt into LEVEL_3_DATA
(async function loadSecondMainLevel() {
    try {
        const resp = await fetch('/level2.txt', { cache: "no-store" });
        if (!resp.ok) throw new Error('Failed to fetch level2.txt');
        const text = await resp.text();
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
        if (Array.isArray(parsed)) {
            LEVEL_3_DATA.splice(0, LEVEL_3_DATA.length, ...parsed);
        } else if (parsed && Array.isArray(parsed.objects)) {
            LEVEL_3_DATA.splice(0, LEVEL_3_DATA.length, ...parsed.objects);
        } else {
            console.warn('level2.txt parsed but did not contain a valid objects array; leaving LEVEL_3_DATA empty.');
        }
    } catch (err) {
        console.warn('Could not load level2.txt for LEVEL_3_DATA:', err);
    }
})();
const LEVEL_4_DATA = [];

// Load third main level data from /level3.txt into LEVEL_4_DATA (Polargeist main level)
(async function loadThirdMainLevel() {
    try {
        const resp = await fetch('/level3.txt', { cache: "no-store" });
        if (!resp.ok) throw new Error('Failed to fetch level3.txt');
        const text = await resp.text();
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
        if (Array.isArray(parsed)) {
            LEVEL_4_DATA.splice(0, LEVEL_4_DATA.length, ...parsed);
        } else if (parsed && Array.isArray(parsed.objects)) {
            LEVEL_4_DATA.splice(0, LEVEL_4_DATA.length, ...parsed.objects);
        } else {
            console.warn('level3.txt parsed but did not contain a valid objects array; leaving LEVEL_4_DATA empty.');
        }
    } catch (err) {
        console.warn('Could not load level3.txt for LEVEL_4_DATA:', err);
    }
})();
const LEVEL_5_DATA = [];
const LEVEL_6_DATA = [];
const LEVEL_7_DATA = [];
const LEVEL_8_DATA = [];
const LEVEL_9_DATA = [];

const ALL_LEVELS = [
    LEVEL_2_DATA, LEVEL_3_DATA, 
    LEVEL_4_DATA, LEVEL_5_DATA, LEVEL_6_DATA, 
    LEVEL_7_DATA, LEVEL_8_DATA, LEVEL_9_DATA
];

const MAIN_LEVEL_NAMES = [
    "Chiptune", "Outwards", "Polargeist"
];

let customLevel = []; 
// ==========================================

 // --- MOD MENU STATE ---
 let isModMenuOpen = false;
 // store the state we should return to when unpausing (so pause works from dying/other states)
 let pausedReturnState = null;
 const MODS = {
     noclip: false,
     speed: 1.0,
     showHitboxes: false,
     lowGravity: false,
     transitions: true,
     autoRestart: false, // when true, automatically restart the level instead of showing the death menu
     multiplayer: true,   // toggle to see other players
     // new toggles
     screenShake: true,   // controls whether screen shake happens on death/effects
     particles: true      // controls whether particles render
 };

 // --- EVENT MODES (seasonal / party) ---
 // Toggleable events: "none", "birthday", "christmas", "halloween", "easter", "summer"
 // These flags persist to localStorage and can be toggled from Settings.
 const EVENT_MODES = {
     active: 'none', // none | birthday | christmas | halloween | easter | summer | thanksgiving
     // quick lookup helpers for convenience
     isBirthday() { return this.active === 'birthday'; },
     isChristmas() { return this.active === 'christmas'; },
     isHalloween() { return this.active === 'halloween'; },
     isEaster() { return this.active === 'easter'; },
     isSummer() { return this.active === 'summer'; },
     isThanksgiving() { return this.active === 'thanksgiving'; }
 };

  // --- PRACTICE MODE / CHECKPOINTS ---
 // Practice mode has been removed; keep variables present but enforce disabled state at runtime.
 let practiceModeEnabled = false;      // permanently disabled
 let practiceCheckpoints = [];         // retained for compatibility but unused
 // timestamp (ms) of the last checkpoint placement to debounce spammy presses/taps (unused)
 let lastCheckpointAt = 0;
 
 // Ensure practice mode remains disabled even if UI code elsewhere tries to toggle it.
 // This interval forces the flag back to false periodically to avoid runtime inconsistencies.
 setInterval(() => { try { practiceModeEnabled = false; } catch (e) { /* ignore */ } }, 200);

 // --- PLATFORMER MODE ---
 // When true (set when starting playtest from the editor), horizontal movement is player-controlled (A/D or Arrow keys)
 // rather than automatic forward progression; Up/W jumps.
 let platformerMode = false;
 // Desktop key state for platformer controls
 let leftPressed = false;
 let rightPressed = false;

/* Practice Mode has been removed — preserve API surface but make it a safe no-op that notifies the user. */
function placePracticeCheckpoint() {
    // keep UX feedback so callers do not silently fail
    editorMessage = "Practice Mode has been removed";
    editorMessageTimer = 90;
    // ensure no side-effects: do not push checkpoints or change state
    return;
}

 function saveEventSettings() {
    try {
        localStorage.setItem('gd_event_mode_v1', EVENT_MODES.active || 'none');
    } catch (e) {
        console.warn('saveEventSettings failed (localStorage)', e);
    }

    // Also persist to the shared room state so the event becomes global.
    try {
        // room may not be initialized yet; guard safely.
        if (typeof room !== 'undefined' && room && typeof room.updateRoomState === 'function') {
            room.updateRoomState({ event_mode: EVENT_MODES.active || 'none' });
        } else {
            // Defer update: if room isn't ready yet, schedule a short retry.
            setTimeout(() => {
                try {
                    if (typeof room !== 'undefined' && room && typeof room.updateRoomState === 'function') {
                        room.updateRoomState({ event_mode: EVENT_MODES.active || 'none' });
                    }
                } catch (e) { /* ignore */ }
            }, 1200);
        }
    } catch (e) {
        console.warn('saveEventSettings failed (room state)', e);
    }
}
 function loadEventSettings() {
     try {
         const raw = localStorage.getItem('gd_event_mode_v1');
         if (raw) EVENT_MODES.active = raw;
     } catch (e) { /* ignore */ }
 }
 // call load immediately so the mode is restored on startup
 loadEventSettings();

 // When noclip is turned on while inside a level, mark this penalty flag.
 // When set to 1 the current level run is disqualified from recording bests/rewards/sync.
 // It remains set until the player leaves and re-enters the level (resetGame clears it).
 let noclipPenalty = 0;
 // Additional stronger run-disqualify flag: once noclip has been enabled at any point before/during a run,
 // the run is permanently disqualified until the player leaves and re-enters the level.
 // This explicitly prevents toggling noclip off mid-run to bypass penalties.
 let noclipRunDisqualified = 0;

// --- CONFIGURATION ---
let targetFPS = 60; // Default FPS
const TILE_SIZE = 40;     
const BASE_GRAVITY = 0.9;     // gravity magnitude (applied as +/− depending on inversion)
// Jump force value is negative in-engine because positive Y = down; store as negative to produce an upward impulse
const BASE_JUMP_FORCE = -12.5;   
// Horizontal speed at 1x playback (units/sec)
const BASE_SPEED = 6;        
const BASE_ROTATION_SPEED = 0.080; 
const BASE_WAVE_SPEED = 6; 
const BASE_SHIP_GRAVITY = 0.34; 
const BASE_SHIP_THRUST = -0.72;  
const BASE_BALL_GRAVITY = 0.53;
const BASE_UFO_GRAVITY = 0.45;
const BASE_UFO_JUMP = 7.12;
const REFERENCE_HEIGHT = 450; 
const GROUND_Y = 11 * TILE_SIZE; 

  // Dynamic Game Colors - default to a single vivid cyan/blue so color triggers affect a more colorful scene
 let gameBackgroundColor = '#00c8ff'; // brighter cyan for a livelier sky/base tint
 let gameFloorColor = '#003366'; // richer deep blue for a more saturated floor tint

function getGravity() { return (MODS.lowGravity ? BASE_GRAVITY * 0.5 : BASE_GRAVITY); }
function getJumpForce() {
    // Make the jump multiplier apply only when platformerMode is enabled.
    // Classic/standard runs will use the base jump force; platformer runs get a slightly stronger jump for snappier platforming.
    return BASE_JUMP_FORCE * (platformerMode ? 1.3 : 1.0);
}
function getSpeed() { return BASE_SPEED * MODS.speed * (player.speedMultiplier || 1); }
function getRotationSpeed() { return BASE_ROTATION_SPEED * MODS.speed; }
function getWaveSpeed() {
    // Make the wave's vertical speed respond to both the global mod speed and the player's current speed multiplier
    // (speed portals set player.speedMultiplier). If player isn't yet defined, default to 1.
    const playerSpeedMult = (typeof player !== 'undefined' && player && typeof player.speedMultiplier === 'number') ? player.speedMultiplier : 1;
    return BASE_WAVE_SPEED * MODS.speed * playerSpeedMult;
}
function getShipGravity() { return (MODS.lowGravity ? BASE_SHIP_GRAVITY * 0.5 : BASE_SHIP_GRAVITY); }
function getShipThrust() { return (MODS.lowGravity ? BASE_SHIP_THRUST * 0.5 : BASE_SHIP_THRUST); }
function getBallGravity() { return (MODS.lowGravity ? BASE_BALL_GRAVITY * 0.5 : BASE_BALL_GRAVITY); }
function getUfoGravity() { return (MODS.lowGravity ? BASE_UFO_GRAVITY * 0.5 : BASE_UFO_GRAVITY); }
function getUfoJump() { return (MODS.lowGravity ? BASE_UFO_JUMP * 0.7 : BASE_UFO_JUMP); }

 // --- ASSETS / COLORS ---
 // audio volume defaults must be declared before any Audio() instances use them
 let musicVolume = 0.65; // master music volume (0..1)
 let sfxVolume = 0.9;    // master SFX volume (0..1)

const COLORS = {
    player: '#FFD700',      
    block: '#000',
    blockBorder: '#FFFFFF', 
    spike: '#000000',
    orb: '#FFFF00',
    orbPurple: '#A020F0',
    orbRed: '#FF0000',
    orbGreen: '#00FF00',
    orbBlue: '#00BFFF',
    orbBlack: '#000000',
    pad: '#FF00FF',         
    portal: '#00FF00',      
    wavePortal: '#00BFFF',  
    shipPortal: '#FF69B4',
    ufoPortal: '#FFA500', 
    cubePortal: '#00FF00',  
    ballPortal: '#FF4500', 
    swingPortal: '#D152FF',
    endPortal: '#FFFFFF',
    colorTrigger: '#FFA500', 
    trail: '#FFFFFF',       
    coin: '#FFD700',        
    menuBtnBorder: '#fff',
    selectOutline: '#FF00FF',
    boxSelect: 'rgba(0, 255, 255, 0.3)',
    boxSelectBorder: '#00FFFF',
    // New decorative block colors
    glass: 'rgba(135,206,235,0.7)',
    metal: '#6E7B8B',
    brick: '#8B3A3A',
    // Speed Portals
    speedSlow: '#FFA500',
    speedNormal: '#0000FF',
    speedFast: '#00FF00',
    speedFaster: '#FF00FF',
    speedFastest: '#FF0000'
};

 // Preload external cube icons so they can be used as cube skins (skinId 0..n)
 const CUBE_ICONS = [];
 (function(){
     // keep the existing icons and append the new cube textures requested
     const srcs = [
         '/Cube001.png',
         '/Cube002.png',
         '/Cube003.png',
         '/d959hne-57085b40-9218-4722-93cd-82fe95ab109f.png',
         '/cube_20.png',
         '/cube_0.png',
         '/cube_303.png',
         '/cube_151.png',
         '/cube_484.png',
         '/cube_445.png',
         '/cube_452.png'
     ];
     for (let i = 0; i < srcs.length; i++) {
         try {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.src = srcs[i];
             CUBE_ICONS.push(img);
         } catch (e) {
             CUBE_ICONS.push(null);
         }
     }
 })();

 // Preload slope texture
 const SLOPE_IMG = new Image();
 SLOPE_IMG.crossOrigin = "anonymous";
 SLOPE_IMG.src = '/Slope.png';

 // Preload square textures for blocks
 const BLOCK_IMG = new Image();
 BLOCK_IMG.crossOrigin = "anonymous";
 BLOCK_IMG.src = '/square_01_001.png';

 const BLOCK_IMG_8 = new Image();
 BLOCK_IMG_8.crossOrigin = "anonymous";
 BLOCK_IMG_8.src = '/square_08_001.png';

 const BLOCK_IMG_6 = new Image();
 BLOCK_IMG_6.crossOrigin = "anonymous";
 BLOCK_IMG_6.src = '/square_06_001.png';

 const BLOCK_IMG_7 = new Image();
 BLOCK_IMG_7.crossOrigin = "anonymous";
 BLOCK_IMG_7.src = '/square_07_001.png';

 // New decorative-only block textures (non-collidable decorative blocks)
 const BLOCK_IMG_5 = new Image();
 BLOCK_IMG_5.crossOrigin = "anonymous";
 BLOCK_IMG_5.src = '/square_f_05_001.png';

 const BLOCK_IMG_9 = new Image();
 BLOCK_IMG_9.crossOrigin = "anonymous";
 BLOCK_IMG_9.src = '/square_09_001.png';

 // Additional decorative texture: Square6767 (new non-collidable decorative block type 62)
 const BLOCK_IMG_6767 = new Image();
 BLOCK_IMG_6767.crossOrigin = "anonymous";
 BLOCK_IMG_6767.src = '/Square6767.png';

 // New Collidable Textured Blocks
 const BLOCK_IMG_02 = new Image(); BLOCK_IMG_02.crossOrigin = "anonymous"; BLOCK_IMG_02.src = '/square_02_001.png';
 const BLOCK_IMG_03 = new Image(); BLOCK_IMG_03.crossOrigin = "anonymous"; BLOCK_IMG_03.src = '/square_03_001.png';
 const BLOCK_IMG_04 = new Image(); BLOCK_IMG_04.crossOrigin = "anonymous"; BLOCK_IMG_04.src = '/square_04_001.png';
 const BLOCK_IMG_F01 = new Image(); BLOCK_IMG_F01.crossOrigin = "anonymous"; BLOCK_IMG_F01.src = '/square_f_01_001.png';
 const BLOCK_IMG_F02 = new Image(); BLOCK_IMG_F02.crossOrigin = "anonymous"; BLOCK_IMG_F02.src = '/square_f_02_001.png';
 const BLOCK_IMG_F03 = new Image(); BLOCK_IMG_F03.crossOrigin = "anonymous"; BLOCK_IMG_F03.src = '/square_f_03_001.png';
 const BLOCK_IMG_F06 = new Image(); BLOCK_IMG_F06.crossOrigin = "anonymous"; BLOCK_IMG_F06.src = '/square_f_06_001.png';
 const BLOCK_IMG_F07 = new Image(); BLOCK_IMG_F07.crossOrigin = "anonymous"; BLOCK_IMG_F07.src = '/square_f_07_001.png';

// New Slab block texture
const BLOCK_IMG_SLAB = new Image();
BLOCK_IMG_SLAB.crossOrigin = "anonymous";
BLOCK_IMG_SLAB.src = '/Slab.png';

// New white collision block texture (used by type 74 / WBL)
const BLOCK_IMG_WHITE = new Image();
BLOCK_IMG_WHITE.crossOrigin = "anonymous";
BLOCK_IMG_WHITE.src = '/whiteblock.png';

 // Preload geometry dash logo for main menu
 const LOGO_IMG = new Image();
 LOGO_IMG.crossOrigin = "anonymous";
 LOGO_IMG.src = '/11618486.png';

 // Preload ball icons so they can be used as textured ball skins (skinId 0..n)
 const BALL_ICONS = [];
 (function(){
     const srcs = [
         '/307-3070366_ball01-geometry-dash-ball-icon.png',
         '/ball06png.png',
         '/ball43png.png',
         '/d988om1-f482be10-e17f-4470-bc26-bd9272b668d1.png',
         '/why-are-top-players-using-this-ball-in-2-2-v0-uk1wj23isb0d1.png',
         // New ball textures (appended, do not remove existing ones)
         '/ball_110.png',
         '/ball_49.png',
         '/ball_62.png',
         '/ball_75.png',
         '/ball_87.png'
     ];
     for (let i = 0; i < srcs.length; i++) {
         try {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.src = srcs[i];
             BALL_ICONS.push(img);
         } catch (e) {
             BALL_ICONS.push(null);
         }
     }
 })();

 // Preload external ship icon/textures (used for ship skinId 0..2) and a UFO icon for UFO skinId 0
 const SHIP_ICON = new Image();
 SHIP_ICON.crossOrigin = "anonymous";
 SHIP_ICON.src = '/3625801597161050.png';

 // Additional ship icons for other ship skins (skinId 1 and 2)
 const SHIP_ICON_1 = new Image();
 SHIP_ICON_1.crossOrigin = "anonymous";
 SHIP_ICON_1.src = '/Ship.webp';

 const SHIP_ICON_2 = new Image();
 SHIP_ICON_2.crossOrigin = "anonymous";
 SHIP_ICON_2.src = '/ship_121 (1).png';

 // New ship icons requested (preserve existing ones)
 const SHIP_ICON_3 = new Image();
 SHIP_ICON_3.crossOrigin = "anonymous";
 SHIP_ICON_3.src = '/ship_9.png';

 const SHIP_ICON_4 = new Image();
 SHIP_ICON_4.crossOrigin = "anonymous";
 SHIP_ICON_4.src = '/ship_10.png';

 const SHIP_ICON_5 = new Image();
 SHIP_ICON_5.crossOrigin = "anonymous";
 SHIP_ICON_5.src = '/ship_26.png';

 const SHIP_ICON_6 = new Image();
 SHIP_ICON_6.crossOrigin = "anonymous";
 SHIP_ICON_6.src = '/ship_17.png';

 const SHIP_ICON_7 = new Image();
 SHIP_ICON_7.crossOrigin = "anonymous";
 SHIP_ICON_7.src = '/ship_37.png';

 const SHIP_ICON_8 = new Image();
 SHIP_ICON_8.crossOrigin = "anonymous";
 SHIP_ICON_8.src = '/ship_45.png';

 // Preload UFO icon textures (used for ufo skinIds 0..n)
 const UFO_ICON = new Image();
 UFO_ICON.crossOrigin = "anonymous";
 UFO_ICON.src = '/Default_ufo.webp';

 // Additional UFO icons requested (preserve existing single UFO icon)
 const UFO_ICONS = [];
 (function(){
     const srcs = [
         '/ufo_1.png',
         '/ufo_2.png',
         '/ufo_3.png',
         '/ufo_4.png',
         '/ufo_5.png',
         '/ufo_6.png',
         '/ufo_7.png',
         '/ufo_8.png'
     ];
     for (let i = 0; i < srcs.length; i++) {
         try {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.src = srcs[i];
             UFO_ICONS.push(img);
         } catch (e) {
             UFO_ICONS.push(null);
         }
     }
 })();

 // Preload swing icon textures (used for swing skinIds 0..n)
 const SWING_ICONS = [];
 (function(){
     const srcs = [
         '/swing_1.png',
         '/swing_4.png',
         '/swing_12.png',
         '/swing_16.png',
         '/swing_17.png',
         '/swing_25.png',
         '/swing_goblin.png'
     ];
     for (let i = 0; i < srcs.length; i++) {
         try {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.src = srcs[i];
             SWING_ICONS.push(img);
         } catch (e) {
             SWING_ICONS.push(null);
         }
     }
 })();

 // Preload wave icon textures (used for wave skinIds 0..n)
 const WAVE_ICONS = [];
 (function(){
     // explicit list of wave textures to use for wave skins (indices 0..7)
     const srcs = [
         '/wave_1.png',
         '/wave_17.png',
         '/wave_18.png',
         '/wave_2.png',
         '/wave_20.png',
         '/wave_26.png',
         '/wave_3.png',
         '/wave_46.png'
     ];
     for (let i = 0; i < srcs.length; i++) {
         const img = new Image();
         img.crossOrigin = "anonymous";
         img.src = srcs[i];
         // store each Image at its index so WAVE_ICONS[skinId] is usable directly
         WAVE_ICONS[i] = img;
     }
     // ensure array length is predictable even if some assets fail to load
     for (let i = 0; i < srcs.length; i++) {
         if (!WAVE_ICONS[i]) WAVE_ICONS[i] = null;
     }
 })();

 // Preload portal-specific textures for visual portals
 const PORTAL_IMAGES = {
     ship: new Image(),
     wave: new Image(),
     ufo: new Image(),
     ball: new Image(),
     cube: new Image(),
     swing: new Image(),
     // gravity portal visuals
     grav_green: new Image(),
     grav_yellow: new Image(),
     grav_blue: new Image()
 };
 PORTAL_IMAGES.ship.crossOrigin = "anonymous"; PORTAL_IMAGES.ship.src = '/portal_ship.png';
 PORTAL_IMAGES.wave.crossOrigin = "anonymous"; PORTAL_IMAGES.wave.src = '/portal_wave.png';
 PORTAL_IMAGES.ufo.crossOrigin = "anonymous"; PORTAL_IMAGES.ufo.src = '/portal_ufo.png';
 PORTAL_IMAGES.ball.crossOrigin = "anonymous"; PORTAL_IMAGES.ball.src = '/portal_ball.png';
 PORTAL_IMAGES.cube.crossOrigin = "anonymous"; PORTAL_IMAGES.cube.src = '/portal_cube.png';
 PORTAL_IMAGES.swing.crossOrigin = "anonymous"; PORTAL_IMAGES.swing.src = '/portal_swing.png';
 // gravity portal textures
 PORTAL_IMAGES.grav_green.crossOrigin = "anonymous"; PORTAL_IMAGES.grav_green.src = '/portal_grav_green.png';
 PORTAL_IMAGES.grav_yellow.crossOrigin = "anonymous"; PORTAL_IMAGES.grav_yellow.src = '/portal_grav_yellow.png';
 PORTAL_IMAGES.grav_blue.crossOrigin = "anonymous"; PORTAL_IMAGES.grav_blue.src = '/portal_grav_blue.png';

 // Preload speed-portal textures (type 20..24 map to 0.5x, 1x, 2x, 3x, 4x)
 const SPEED_PORTAL_IMAGES = {
     '20': new Image(), // 0.5x - slow
     '21': new Image(), // 1x  - normal
     '22': new Image(), // 2x  - double
     '23': new Image(), // 3x  - triple
     '24': new Image()  // 4x  - fastest
 };
 SPEED_PORTAL_IMAGES['20'].crossOrigin = "anonymous"; SPEED_PORTAL_IMAGES['20'].src = '/0.5x_speed_portal.webp';
 SPEED_PORTAL_IMAGES['21'].crossOrigin = "anonymous"; SPEED_PORTAL_IMAGES['21'].src = '/1x_Speed_Portal.webp';
 SPEED_PORTAL_IMAGES['22'].crossOrigin = "anonymous"; SPEED_PORTAL_IMAGES['22'].src = '/2x_Speed_Portal.webp';
 SPEED_PORTAL_IMAGES['23'].crossOrigin = "anonymous"; SPEED_PORTAL_IMAGES['23'].src = '/3x_Speed_Portal.webp';
 SPEED_PORTAL_IMAGES['24'].crossOrigin = "anonymous"; SPEED_PORTAL_IMAGES['24'].src = '/4x_Speed_Portal.webp';

 // Preload saw texture for rotating saw hazard (type 30)
 const SAW_IMG = new Image();
 SAW_IMG.crossOrigin = "anonymous";
 SAW_IMG.src = '/DtApUtGxk4gtd-_JLn9kbhTk6knTYKy2Pbdr7XKhWDIkg_M0wHEZbij60QesG0detiJuP8YF-eQn9tCFV71YpQ.webp';

 // Preload spike texture and expose as shared spike image for all spike variants
 const SPIKE_IMG = new Image();
 SPIKE_IMG.crossOrigin = "anonymous";
 SPIKE_IMG.src = '/RegularSpike01.png';

 // Preload half-height spike texture (used for type 7 / small half-block spikes)
 const SPIKE_HALF_IMG = new Image();
 SPIKE_HALF_IMG.crossOrigin = "anonymous";
 SPIKE_HALF_IMG.src = '/spike_02_001.png';

 // Preload Main Menu Button Textures
 const MENU_TEXTURES = {
     play: new Image(),
     editor: new Image(),
     skins: new Image(),
     leaderboard: new Image(),
     settings: new Image()
 };
 MENU_TEXTURES.play.crossOrigin = "anonymous"; MENU_TEXTURES.play.src = '/GJ_playBtn_001.png';
 MENU_TEXTURES.editor.crossOrigin = "anonymous"; MENU_TEXTURES.editor.src = '/online-button.png';
MENU_TEXTURES.online = new Image();
MENU_TEXTURES.online.crossOrigin = "anonymous"; MENU_TEXTURES.online.src = '/GJ_plainBtn_001.png';
 // Discord texture for the new Discord button
MENU_TEXTURES.discord = new Image();
MENU_TEXTURES.discord.crossOrigin = "anonymous"; MENU_TEXTURES.discord.src = '/gj_discordIcon_001.png';

// GDDP button texture (use gddp.png as requested)
MENU_TEXTURES.gddp = new Image();
MENU_TEXTURES.gddp.crossOrigin = "anonymous";
MENU_TEXTURES.gddp.src = '/gddp.png';

// Lists button texture (use existing plain button if a specific asset is missing)
MENU_TEXTURES.list = new Image();
MENU_TEXTURES.list.crossOrigin = "anonymous"; MENU_TEXTURES.list.src = '/List.png'; // use List.png as the Lists icon
  // Daily levels button texture
 MENU_TEXTURES.daily = new Image();
 MENU_TEXTURES.daily.crossOrigin = "anonymous"; MENU_TEXTURES.daily.src = '/Daily.png';
 // Hall of Fame texture (optional - keep placeholder if missing)
 MENU_TEXTURES.halloffame = new Image();
 MENU_TEXTURES.halloffame.crossOrigin = "anonymous"; MENU_TEXTURES.halloffame.src = '/halloffame.png';
 // Hall of Fame texture (optional - keep placeholder if missing)
 MENU_TEXTURES.halloffame = new Image();
 MENU_TEXTURES.halloffame.crossOrigin = "anonymous"; MENU_TEXTURES.halloffame.src = '/halloffame.png';
 // Owner-only drag icon uses the existing move-trigger texture for a clear "drag" affordance
 MENU_TEXTURES.drag = null;
 MENU_TEXTURES.skins.crossOrigin = "anonymous"; MENU_TEXTURES.skins.src = '/iJMdxfhYHHHioP1dIGT-HAkC-rlC6tnkBMqKqAMU4nyGyFTlR_jQf1nseSj2SqfUt2E7LJ0zIWmZXik4zHFukQ.webp';

 // Preload small admin / creator icons once to avoid creating broken Image instances at render time
 const PRELOAD_ELDER_IMG = new Image();
 PRELOAD_ELDER_IMG.crossOrigin = "anonymous";
 PRELOAD_ELDER_IMG.src = '/eldermoderator.png';

 const PRELOAD_MOD_IMG = new Image();
 PRELOAD_MOD_IMG.crossOrigin = "anonymous";
 PRELOAD_MOD_IMG.src = '/moderator.png';

 const PRELOAD_CREATORPOINT_IMG = new Image();
 PRELOAD_CREATORPOINT_IMG.crossOrigin = "anonymous";
 PRELOAD_CREATORPOINT_IMG.src = '/Creatorpoint.png';

 // Preload like/dislike icons to replace emoji in UI
 const LIKE_IMG = new Image();
 LIKE_IMG.crossOrigin = "anonymous";
 LIKE_IMG.src = '/GJ_likesIcon_001.png';
 const DISLIKE_IMG = new Image();
 DISLIKE_IMG.crossOrigin = "anonymous";
 DISLIKE_IMG.src = '/GJ_dislikesIcon_001.png';
 MENU_TEXTURES.leaderboard.crossOrigin = "anonymous"; MENU_TEXTURES.leaderboard.src = '/GJ_levelLeaderboardBtn_001.png';
 MENU_TEXTURES.settings.crossOrigin = "anonymous"; MENU_TEXTURES.settings.src = '/GJ_optionsBtn_001.png';

 // Preload New Icons
 const COIN_IMG = new Image();
 COIN_IMG.crossOrigin = "anonymous";
 COIN_IMG.src = '/geometry-dash-secret-coin.gif';
 // Ensure the GIF is actually animated by the browser when used as a canvas source:
 // some browsers only advance GIF frames if the <img> is part of the document flow.
 // Append a hidden image element to the DOM so it keeps playing; drawing the image
 // into the canvas each frame will therefore show the animated frames.
 (function ensureGifAnimates(img) {
     try {
         // Keep the image in the DOM so browsers advance GIF frames when the image is used as a canvas source.
         // Place it offscreen and visually hidden but not display:none so animation continues.
         img.style.position = 'absolute';
         img.style.left = '-9999px';
         img.style.top = '-9999px';
         // Keep a tiny visible size (1px) and fully transparent so it doesn't affect layout or visuals.
         img.style.width = '1px';
         img.style.height = '1px';
         img.style.pointerEvents = 'none';
         img.style.opacity = '0';
         img.style.visibility = 'visible';
         img.style.zIndex = '-9999';
         // ensure it's not display:none which would prevent GIF frame advancement in some browsers
         img.style.display = 'block';
         // mark as non-interactive for accessibility
         img.setAttribute('aria-hidden', 'true');
         if (document && document.body) {
             document.body.appendChild(img);
         } else {
             document.addEventListener('DOMContentLoaded', () => {
                 document.body.appendChild(img);
             });
         }
     } catch (e) {
         // silent fallback if DOM not available or append fails
         console.warn('Could not append COIN_IMG to DOM for GIF animation', e);
     }
 })(COIN_IMG);

// Preload pad texture (use bump_03_001.png for pad visuals instead of the vector fallback)
const PAD_IMG = new Image();
PAD_IMG.crossOrigin = "anonymous";
PAD_IMG.src = '/bump_03_001.png';

  // Preload move trigger icon (movetrigger.png)
 const MOVETRIG_IMG = new Image();
 MOVETRIG_IMG.crossOrigin = "anonymous";
 MOVETRIG_IMG.src = '/movetrigger.png';
 // assign drag texture after MOVETRIG_IMG is defined to avoid temporal-dead-zone ReferenceError
 try { MENU_TEXTURES.drag = MOVETRIG_IMG; } catch (e) { MENU_TEXTURES.drag = null; }

// Preload toggle trigger icon (toggletrigger.png) - new toggle trigger visual
const TOGGLETRIG_IMG = new Image();
TOGGLETRIG_IMG.crossOrigin = "anonymous";
TOGGLETRIG_IMG.src = '/toggletrigger.png';

 const STAR_IMG = new Image();
 STAR_IMG.crossOrigin = "anonymous";
 STAR_IMG.src = '/whats-the-fastest-way-to-grind-each-stat-in-geometry-dash-v0-3kx0s5w22rme1.webp';

 const ORB_IMG = new Image();
 ORB_IMG.crossOrigin = "anonymous";
 ORB_IMG.src = '/static-assets-upload3164600327392925249.webp';

 // Preload individual orb textures referenced by trigger types so drawSingleObject can use them.
 // Type mapping:
 // 3  -> yellow orb texture (ring_01_001.png)
 // 15 -> pink orb texture (ring_03_001.png)
 // 16 -> red orb texture (ring_02_001.png)
 // 18 -> blue orb texture (gravring_01_001.png)
 // 17 -> green orb texture (gravJumpRing_01_001.png)
 // 19 -> black orb texture (dropRing_01_001.png)
 const ORB_TEXTURES = {};
 (function() {
     const mapping = {
         3: '/ring_01_001.png',
         15: '/ring_03_001.png',
         16: '/ring_02_001.png',
         18: '/gravring_01_001.png',
         17: '/gravJumpRing_01_001.png',
         19: '/dropRing_01_001.png'
     };
     for (const t in mapping) {
         try {
             const img = new Image();
             img.crossOrigin = "anonymous";
             img.src = mapping[t];
             ORB_TEXTURES[t] = img;
         } catch (e) {
             ORB_TEXTURES[t] = null;
         }
     }
 })();

 // Preload Difficulty Icons
 const DIFF_ICONS = {
     "NA": new Image(),
     "Auto": new Image(),
     "Easy": new Image(),
     "Normal": new Image(),
     "Hard": new Image(),
     "Harder": new Image(),
     "Insane": new Image(),
     "Easy Demon": new Image(),
     "Medium Demon": new Image(),
     "Hard Demon": new Image(),
     "Insane Demon": new Image(),
     "Extreme Demon": new Image()
 };
 DIFF_ICONS["NA"].src = '/diffIcon_00_btn_001.png';
 DIFF_ICONS["Auto"].src = '/diffIcon_auto_btn_001.png';
 DIFF_ICONS["Easy"].src = '/Easy-1.png';
 DIFF_ICONS["Normal"].src = '/Normal.png';
 DIFF_ICONS["Hard"].src = '/Hard.png';
 DIFF_ICONS["Harder"].src = '/Harder.png';
 DIFF_ICONS["Insane"].src = '/Insane (1).png';
 DIFF_ICONS["Easy Demon"].src = '/Easy_Demon.png';
 DIFF_ICONS["Medium Demon"].src = '/Medium_Demon.webp';
 DIFF_ICONS["Hard Demon"].src = '/Hard_Demon.png';
 DIFF_ICONS["Insane Demon"].src = '/InsaneDemon.png';
 DIFF_ICONS["Extreme Demon"].src = '/Extreme_demon_2.png';
 Object.values(DIFF_ICONS).forEach(img => { img.crossOrigin = "anonymous"; });

 const DIFFICULTY_LIST = ["NA", "Auto", "Easy", "Normal", "Hard", "Harder", "Insane", "Easy Demon", "Medium Demon", "Hard Demon", "Insane Demon", "Extreme Demon"];

 // Preload decoration images (types 40..59) mapping to the actual deco assets included in the project.
 // Sticking to fixed project-provided filenames to maintain visual consistency.
 // NOTE: Type 58 (pulse1) is intentionally bound to Pulse1.png and must not be replaced.
 // NOTE: Type 59 (pulse2) is hardbound to /Pulse2.png and must never be changed by runtime logic.
 const DECO_MAP = {
     40: '/deco (42).png',
     41: '/deco (43).png',
     42: '/deco (44).png',
     43: '/deco (45).png',
     44: '/deco (46).png',
     45: '/deco (47).png',
     46: '/deco (48).png',
     47: '/deco (49).png',
     48: '/deco (50).png',
     49: '/deco (51).png',
     50: '/deco (52).png',
     51: '/deco (53).png',
     52: '/deco (54).png',
     53: '/deco (55).png',
     54: '/deco (56).png',
     // New two-tile tall chain decoration using the project's deco (50).png asset
     57: '/Chain.png',
     // pulse1 MUST ALWAYS use Pulse1.png (hardbound)
     58: '/Pulse1.png',
     // pulse2 MUST ALWAYS use Pulse2.png (hardbound) — never change this at runtime
     59: '/Pulse2.png'
 };
 const DECO_IMAGES = {};
 for (const t in DECO_MAP) {
     try {
         const img = new Image();
         img.crossOrigin = "anonymous";
         // enforce hardbinding for pulse1 and pulse2: prevent any later reassignment by storing a non-writable reference
         img.src = DECO_MAP[t];
         DECO_IMAGES[t] = img;
         // make the property non-configurable to reduce accidental overwrites
         try {
             Object.defineProperty(DECO_IMAGES, t, { value: img, writable: false, configurable: false, enumerable: true });
         } catch (e) {
             // ignore if environment doesn't allow redefinition; the src binding above is primary
         }
     } catch (e) {
         // preserve a stable null slot for missing assets
         try { Object.defineProperty(DECO_IMAGES, t, { value: null, writable: false, configurable: false, enumerable: true }); } catch (e2) { DECO_IMAGES[t] = null; }
     }
 }

 // Preload tiled background image (used for game/editor menus/background)
 const BG_IMG = new Image();
 BG_IMG.crossOrigin = "anonymous";
 BG_IMG.src = '/Screenshot_20260104_035632_Opera.png';

 // Preload floor texture (uses the provided grayscale gradient asset)
 const FLOOR_IMG = new Image();
 FLOOR_IMG.crossOrigin = "anonymous";
 FLOOR_IMG.src = '/Screenshot_20260104_035859_Opera.png';

 // Preload death sound effect and ensure it can be reused immediately on each death
 const DEATH_SOUND = new Audio('/Geometry Dash Death Sound - Sound Effect (HD) (1).mp3');
 try { DEATH_SOUND.crossOrigin = "anonymous"; } catch (e) {}
 DEATH_SOUND.volume = sfxVolume;

 // Preload level-complete sound so it can be played when finishing a level
 const LEVEL_COMPLETE_SOUND = new Audio('/Geometry Dash Level Complete Sound Effect.mp3');
 try { LEVEL_COMPLETE_SOUND.crossOrigin = "anonymous"; } catch (e) {}
 LEVEL_COMPLETE_SOUND.volume = sfxVolume;

 // Preload main menu background music and keep it looping while in the main menu
 const MENU_MUSIC = new Audio('/584131_Geometry-Dash-Menu-Theme.mp3');
 try { MENU_MUSIC.crossOrigin = "anonymous"; } catch (e) {}
 MENU_MUSIC.loop = true;
 MENU_MUSIC.volume = musicVolume;

 // Compute a realistic loading progress based on actual preloaded assets (images & key audio).
 // This inspects known preloaded image variables/arrays and audio elements and returns a fraction 0..1.
 function computeLoadingProgress() {
     try {
         const imageSlots = [];

         // Single-image variables (common preloaded image refs)
         const singles = [
             SLOPE_IMG, BLOCK_IMG, BLOCK_IMG_8, BLOCK_IMG_6, BLOCK_IMG_7,
             BLOCK_IMG_5, BLOCK_IMG_9, BLOCK_IMG_6767,
             BLOCK_IMG_02, BLOCK_IMG_03, BLOCK_IMG_04, BLOCK_IMG_F01, BLOCK_IMG_F02, BLOCK_IMG_F03, BLOCK_IMG_F06, BLOCK_IMG_F07,
             LOGO_IMG, SHIP_ICON, SHIP_ICON_1, SHIP_ICON_2, SHIP_ICON_3, SHIP_ICON_4, SHIP_ICON_5, SHIP_ICON_6, SHIP_ICON_7, SHIP_ICON_8,
             UFO_ICON, BG_IMG, FLOOR_IMG, PAD_IMG, STAR_IMG, ORB_IMG, COIN_IMG, SAW_IMG, SPIKE_IMG
         ];
         imageSlots.push(...singles);

         // Arrays of images
         if (Array.isArray(CUBE_ICONS)) imageSlots.push(...CUBE_ICONS);
         if (Array.isArray(BALL_ICONS)) imageSlots.push(...BALL_ICONS);
         if (Array.isArray(UFO_ICONS)) imageSlots.push(...UFO_ICONS);
         if (Array.isArray(SWING_ICONS)) imageSlots.push(...SWING_ICONS);
         if (Array.isArray(WAVE_ICONS)) imageSlots.push(...WAVE_ICONS);

         // Portal images object
         if (typeof PORTAL_IMAGES === 'object') {
             for (const k in PORTAL_IMAGES) imageSlots.push(PORTAL_IMAGES[k]);
         }

         // Speed portal images
         if (typeof SPEED_PORTAL_IMAGES === 'object') {
             for (const k in SPEED_PORTAL_IMAGES) imageSlots.push(SPEED_PORTAL_IMAGES[k]);
         }

         // deco images map
         if (typeof DECO_IMAGES === 'object') {
             for (const k in DECO_IMAGES) {
                 imageSlots.push(DECO_IMAGES[k]);
             }
         }

         // DIFF_ICONS object
         if (typeof DIFF_ICONS === 'object') {
             for (const k in DIFF_ICONS) imageSlots.push(DIFF_ICONS[k]);
         }

         // MENU_TEXTURES values
         if (typeof MENU_TEXTURES === 'object') {
             for (const k in MENU_TEXTURES) imageSlots.push(MENU_TEXTURES[k]);
         }

         const imgs = imageSlots.filter(Boolean);

         // count images ready (treat retry/force-marked images as ready so progress never stalls)
         let totalImages = imgs.length;
         let readyImages = 0;
         for (const img of imgs) {
             try {
                 // Consider an image ready if:
                 // - it is fully loaded (complete + naturalWidth > 0)
                 // - OR it was force-marked by the retry/failsafe loader (img._forceLoaded)
                 // - OR it has an explicit _loadedOk flag set by other checks
                 if (!img) continue;
                 if ((img.complete && img.naturalWidth && img.naturalWidth > 0) || img._forceLoaded || img._loadedOk) {
                     readyImages++;
                 }
             } catch (e) {}
         }

         // Audio readiness: include a few important audio elements as part of the loading set.
         const audioSlots = [DEATH_SOUND, LEVEL_COMPLETE_SOUND, MENU_MUSIC];
         let totalAudio = 0;
         let readyAudio = 0;
         for (const a of audioSlots) {
             if (!a) continue;
             totalAudio++;
             try {
                 // readyState >= 2 (HAVE_CURRENT_DATA) indicates the browser has loaded enough to play
                 if (typeof a.readyState === 'number' && a.readyState >= 2) readyAudio++;
                 else {
                     if (!isNaN(a.duration) && a.duration > 0) readyAudio++;
                 }
             } catch (e) {}
         }

         // Compose final fraction: images count for ~85%, audio for ~15%
         const imageWeight = 0.85;
         const audioWeight = 0.15;

         const imageFrac = totalImages === 0 ? 1 : (readyImages / totalImages);
         const audioFrac = totalAudio === 0 ? 1 : (readyAudio / totalAudio);

         const combined = (imageFrac * imageWeight) + (audioFrac * audioWeight);
         return Math.max(0, Math.min(1, combined));
     } catch (e) {
         return 1;
     }
 }

/* --- ASSET RETRY / FAILSAFE LOADER ---
   Periodically retry failed image assets a few times and then mark them as
   'force-loaded' so computeLoadingProgress never gets stuck waiting on dead URLs.
   This runs independently of the main loader and is safe to leave enabled.
*/
(function setupAssetRetry() {
    // How many times to retry each image before giving up
    const MAX_RETRIES = 3;
    // Minimum ms between retry attempts for a given image
    const RETRY_INTERVAL_MS = 1500;
    // How often (ms) to scan and attempt retries across all known asset slots
    const SCAN_INTERVAL_MS = 900;

    // Helper to collect the same imageSlots used by computeLoadingProgress.
    function collectImageSlots() {
        const imageSlots = [];

        // Single-image variables (common preloaded image refs)
        const singles = [
            SLOPE_IMG, BLOCK_IMG, BLOCK_IMG_8, BLOCK_IMG_6, BLOCK_IMG_7,
            BLOCK_IMG_5, BLOCK_IMG_9, BLOCK_IMG_6767,
            BLOCK_IMG_02, BLOCK_IMG_03, BLOCK_IMG_04, BLOCK_IMG_F01, BLOCK_IMG_F02, BLOCK_IMG_F03, BLOCK_IMG_F06, BLOCK_IMG_F07,
            LOGO_IMG, SHIP_ICON, SHIP_ICON_1, SHIP_ICON_2, SHIP_ICON_3, SHIP_ICON_4, SHIP_ICON_5, SHIP_ICON_6, SHIP_ICON_7, SHIP_ICON_8,
            UFO_ICON, BG_IMG, FLOOR_IMG, PAD_IMG, STAR_IMG, ORB_IMG, COIN_IMG, SAW_IMG, SPIKE_IMG
        ];
        imageSlots.push(...singles);

        // Arrays of images
        if (Array.isArray(CUBE_ICONS)) imageSlots.push(...CUBE_ICONS);
        if (Array.isArray(BALL_ICONS)) imageSlots.push(...BALL_ICONS);
        if (Array.isArray(UFO_ICONS)) imageSlots.push(...UFO_ICONS);
        if (Array.isArray(SWING_ICONS)) imageSlots.push(...SWING_ICONS);
        if (Array.isArray(WAVE_ICONS)) imageSlots.push(...WAVE_ICONS);

        // Portal images object
        if (typeof PORTAL_IMAGES === 'object') {
            for (const k in PORTAL_IMAGES) imageSlots.push(PORTAL_IMAGES[k]);
        }

        // Speed portal images
        if (typeof SPEED_PORTAL_IMAGES === 'object') {
            for (const k in SPEED_PORTAL_IMAGES) imageSlots.push(SPEED_PORTAL_IMAGES[k]);
        }

        // deco images map
        if (typeof DECO_IMAGES === 'object') {
            for (const k in DECO_IMAGES) {
                imageSlots.push(DECO_IMAGES[k]);
            }
        }

        // DIFF_ICONS object
        if (typeof DIFF_ICONS === 'object') {
            for (const k in DIFF_ICONS) imageSlots.push(DIFF_ICONS[k]);
        }

        // MENU_TEXTURES values
        if (typeof MENU_TEXTURES === 'object') {
            for (const k in MENU_TEXTURES) imageSlots.push(MENU_TEXTURES[k]);
        }

        return imageSlots.filter(Boolean);
    }

    function tryRetryImage(img) {
        if (!img || typeof img !== 'object') return;
        // If the image has already been marked as force-loaded, skip retries
        if (img._forceLoaded) return;
        // If image is complete and has non-zero naturalWidth, it's good
        try {
            if (img.complete && img.naturalWidth && img.naturalWidth > 0) {
                img._loadedOk = true;
                return;
            }
        } catch (e) {
            // ignore read errors
        }

        const now = Date.now();
        img._retryCount = img._retryCount || 0;
        img._lastAttempt = img._lastAttempt || 0;

        // If we haven't attempted recently, attempt another retry
        if (now - img._lastAttempt > RETRY_INTERVAL_MS && img._retryCount < MAX_RETRIES) {
            try {
                // Force a reload by clearing src then reassigning (some browsers optimize away identical src sets)
                const src = img.src;
                img._retryCount++;
                img._lastAttempt = now;
                // Create a tiny cache-buster on retry to avoid watermarked cached failures
                const cacheBust = (src.indexOf('?') === -1) ? ('?retry=' + img._retryCount) : ('&retry=' + img._retryCount);
                // Some images are data URLs or object URLs — only append cache-bust if URL looks like http(s) or relative path
                if (typeof src === 'string' && /(^\/|https?:)/.test(src)) {
                    img.src = src + cacheBust;
                } else {
                    // fallback: reassign same src
                    img.src = src;
                }
            } catch (e) {
                // ignore errors — we'll mark as failed later if retries exhausted
                img._lastAttempt = now;
            }
        } else if (img._retryCount >= MAX_RETRIES) {
            // mark as force-loaded so computeLoadingProgress treats it as ready
            img._forceLoaded = true;
        }
    }

    // Periodic scan to retry failing images
    setInterval(() => {
        try {
            const slots = collectImageSlots();
            for (const img of slots) {
                tryRetryImage(img);
            }
        } catch (e) {
            // silent
        }
    }, SCAN_INTERVAL_MS);
})();

/* --- SKINS & CUSTOMIZATION ---
   Persist selected appearance (skins + color) to localStorage so preferences
   survive page reloads. */
let playerSkin = 0;
let playerWaveSkin = 0;
let playerShipSkin = 0;
let playerBallSkin = 0;
let playerUfoSkin = 0;
let playerSwingSkin = 0;
let playerColor = '#FFD700';
let editingSkinMode = 'cube';

// helper: save/load selected appearance (skins + color)
function saveAppearance() {
    try {
        const payload = {
            playerSkin, playerWaveSkin, playerShipSkin, playerBallSkin, playerUfoSkin, playerSwingSkin, playerColor
        };
        localStorage.setItem('gd_selected_appearance_v1', JSON.stringify(payload));
    } catch (e) { console.warn('saveAppearance failed', e); }
}
function loadAppearance() {
    try {
        const raw = localStorage.getItem('gd_selected_appearance_v1');
        if (!raw) return;
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
            if (typeof p.playerSkin === 'number') playerSkin = p.playerSkin;
            if (typeof p.playerWaveSkin === 'number') playerWaveSkin = p.playerWaveSkin;
            if (typeof p.playerShipSkin === 'number') playerShipSkin = p.playerShipSkin;
            if (typeof p.playerBallSkin === 'number') playerBallSkin = p.playerBallSkin;
            if (typeof p.playerUfoSkin === 'number') playerUfoSkin = p.playerUfoSkin;
            if (typeof p.playerSwingSkin === 'number') playerSwingSkin = p.playerSwingSkin;
            if (typeof p.playerColor === 'string') playerColor = p.playerColor;
        }
    } catch (e) { console.warn('loadAppearance failed', e); }
}

/* Persist runtime settings (mods / FPS / click-between-frames) to localStorage */
function saveSettings() {
    try {
        const payload = {
            MODS: {
                noclip: !!MODS.noclip,
                speed: Number(MODS.speed) || 1.0,
                showHitboxes: !!MODS.showHitboxes,
                lowGravity: !!MODS.lowGravity,
                transitions: !!MODS.transitions,
                autoRestart: !!MODS.autoRestart,
                multiplayer: !!MODS.multiplayer,
                // new: screen shake toggle
                screenShake: typeof MODS.screenShake === 'boolean' ? MODS.screenShake : true,
                // new: particle rendering toggle
                particles: typeof MODS.particles === 'boolean' ? MODS.particles : true
            },
            // Preserve explicit "0" for unlimited FPS instead of coercing to 60.
            targetFPS: (typeof targetFPS === 'number' && targetFPS === 0) ? 0 : (Number(targetFPS) || 60),
            clickBetweenFrames: !!clickBetweenFrames,
            // VSync persisted as a boolean; when true the game will set targetFPS to 0 (unlimited) to match rAF.
            vsync: !!useVsync,
            // audio volumes
            musicVolume: Number(musicVolume) || 0.65,
            sfxVolume: Number(sfxVolume) || 0.9
        };
        localStorage.setItem('gd_runtime_settings_v1', JSON.stringify(payload));
    } catch (e) { console.warn('saveSettings failed', e); }
}
function loadSettings() {
    try {
        const raw = localStorage.getItem('gd_runtime_settings_v1');
        if (!raw) return;
        const p = JSON.parse(raw);
        if (!p || typeof p !== 'object') return;
        if (p.MODS && typeof p.MODS === 'object') {
            MODS.noclip = !!p.MODS.noclip;
            MODS.speed = (typeof p.MODS.speed === 'number') ? p.MODS.speed : MODS.speed;
            MODS.showHitboxes = !!p.MODS.showHitboxes;
            showHitboxes = !!p.MODS.showHitboxes;
            MODS.lowGravity = !!p.MODS.lowGravity;
            MODS.transitions = typeof p.MODS.transitions === 'boolean' ? p.MODS.transitions : MODS.transitions;
            MODS.autoRestart = !!p.MODS.autoRestart;
            MODS.multiplayer = typeof p.MODS.multiplayer === 'boolean' ? p.MODS.multiplayer : MODS.multiplayer;
            // load new screenshake toggle (default true if missing)
            MODS.screenShake = (typeof p.MODS.screenShake === 'boolean') ? p.MODS.screenShake : (typeof MODS.screenShake === 'boolean' ? MODS.screenShake : true);
            // load particles toggle (default true if missing)
            MODS.particles = (typeof p.MODS.particles === 'boolean') ? p.MODS.particles : (typeof MODS.particles === 'boolean' ? MODS.particles : true);
        }
        if (typeof p.targetFPS === 'number') targetFPS = p.targetFPS;
        if (typeof p.clickBetweenFrames === 'boolean') clickBetweenFrames = p.clickBetweenFrames;
        // load vsync preference; if enabled, ensure targetFPS is set to 0 (unlimited) to use rAF/vsync
        if (typeof p.vsync === 'boolean') {
            useVsync = p.vsync;
            if (useVsync) {
                targetFPS = 0;
            } else {
                // if the stored targetFPS was 0 because of vsync, fall back to 60 for non-vsync mode
                if (targetFPS === 0) targetFPS = 60;
            }
        }
        // audio volumes
        if (typeof p.musicVolume === 'number') {
            musicVolume = Math.max(0, Math.min(1, p.musicVolume));
            try { if (MENU_MUSIC) MENU_MUSIC.volume = musicVolume; } catch (e) {}
            try { if (musicAudio) musicAudio.volume = musicVolume; } catch (e) {}
        }
        if (typeof p.sfxVolume === 'number') {
            sfxVolume = Math.max(0, Math.min(1, p.sfxVolume));
            try { if (DEATH_SOUND) DEATH_SOUND.volume = sfxVolume; } catch (e) {}
            try { if (LEVEL_COMPLETE_SOUND) LEVEL_COMPLETE_SOUND.volume = sfxVolume; } catch (e) {}
        }
    } catch (e) { console.warn('loadSettings failed', e); }
}

// Death effect selection: "classic" free, "explosion" costs 100 orbs
let deathEffects = [
    { id: 'classic', label: 'Classic', cost: 0 },
    { id: 'explosion', label: 'Explosion', cost: 100 }
];
// selectedDeathEffect stored in localStorage to persist choice
let selectedDeathEffect = localStorage.getItem('gd_selected_death_effect') || 'classic';

let playerStats = {
    stars: parseInt(localStorage.getItem('gd_stars') || '0'),
    orbs: parseInt(localStorage.getItem('gd_orbs') || '0'),
    // new: user coins (persisted similarly to stars/orbs)
    coins: parseInt(localStorage.getItem('gd_coins') || '0'),
    unlockedSkins: JSON.parse(localStorage.getItem('gd_unlocked_skins_v2') || '{"cube":[0],"ship":[0],"ball":[0],"ufo":[0],"wave":[0],"swing":[0]}')
};
const SKIN_COST = 50;
let totalPlaytime = parseInt(localStorage.getItem('gd_playtime') || '0');
let lastSyncTime = 0;

function saveStats() {
    localStorage.setItem('gd_stars', playerStats.stars);
    localStorage.setItem('gd_orbs', playerStats.orbs);
    // persist new coins value
    localStorage.setItem('gd_coins', playerStats.coins);
    localStorage.setItem('gd_playtime', totalPlaytime);
    localStorage.setItem('gd_unlocked_skins_v2', JSON.stringify(playerStats.unlockedSkins));
    syncStatsToDatabase();
}

async function syncStatsToDatabase() {
    if (!currentUser) return;
    const now = Date.now();
    if (now - lastSyncTime < 10000) return; // limit sync to once every 10s
    lastSyncTime = now;
    
    // Identify all existing records for the current user to prevent duplicates
    const userRecords = globalStats.filter(s => s.username === currentUser.username);
    const data = {
        stars: playerStats.stars,
        orbs: playerStats.orbs,
        playtime: totalPlaytime
    };
    try {
        if (userRecords.length > 0) {
            // Update the primary record (the first one found)
            await room.collection('gd_user_stats').update(userRecords[0].id, data);
            
            // Clean up any existing duplicate records found in the database
            if (userRecords.length > 1) {
                for (let i = 1; i < userRecords.length; i++) {
                    try {
                        await room.collection('gd_user_stats').delete(userRecords[i].id);
                    } catch (e) {
                        // Ignore individual deletion errors if multiple syncs happen
                    }
                }
            }
        } else {
            // No record exists for this user yet, so create a new one
            await room.collection('gd_user_stats').create(data);
        }
    } catch(err) { console.warn("Sync stats failed", err); }
}

const AVAILABLE_COLORS = [
    '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF',
    '#FFA500', '#FFFFFF', '#800080', '#FFC0CB', '#FFD700', '#008080'
];

// --- MENU BUTTONS ---
const MENU_BUTTONS = {
    play: { x: 0, y: 0, r: 60, color: '#00FF00', label: '▶', scale: 1.0, targetScale: 1.0 },
    skins: { x: 0, y: 0, r: 40, color: '#A020F0', label: '👕', scale: 1.0, targetScale: 1.0 },
    editor: { x: 0, y: 0, r: 40, color: '#FFA500', label: '🛠️', scale: 1.0, targetScale: 1.0 },
    online: { x: 0, y: 0, r: 40, color: '#00BFFF', label: '🌐', scale: 1.0, targetScale: 1.0 },
    // Discord button (new): uses the discord texture and shows label under the button
    discord: { x: 0, y: 0, r: 40, color: '#5865F2', label: 'DISCORD', scale: 1.0, targetScale: 1.0 },
    // New GDDP button (global rank/packs) — uses gddp.png texture (icon-only; label removed so icon displays)
    gddp: { x: 0, y: 0, r: 40, color: '#FFA500', label: '', scale: 1.0, targetScale: 1.0 },
    // New Lists button (owner-created lists)
    list: { x: 0, y: 0, r: 40, color: '#FFA500', label: '📜', scale: 1.0, targetScale: 1.0 },
    // Daily levels (owner-managed single daily level)
    daily: { x: 0, y: 0, r: 36, color: '#FFD700', label: 'DAILY', scale: 1.0, targetScale: 1.0 },
    // Endless mode small square button (placed near Play)
    endless: { x: 0, y: 0, r: 20, color: '#FFD700', label: 'Endless', scale: 1.0, targetScale: 1.0 },
    // Owner-only draggable button (owner can move it and positions sync to room state)
    // square: true -> render as square; toggles global dragMode when clicked, allowing owner to drag any menu button

    // Hall of Fame quick-access (round, white outline) - owner can add curated online levels here
    halloffame: { x: 0, y: 0, r: 36, color: '#FFFFFF', label: '', scale: 1.0, targetScale: 1.0 },
    // make leaderboard and settings match the online button size so they don't appear slightly flat
    leaderboard: { x: 0, y: 0, r: 40, color: '#FFD700', label: '🏆', scale: 1.0, targetScale: 1.0 },
    settings: { x: 0, y: 0, r: 40, color: '#888', label: '⚙', scale: 1.0, targetScale: 1.0 }
};



// Throttle syncing of button positions to shared room state so owner dragging updates are sent
// frequently but not every pointer move (reduces network churn).
let __lastButtonSyncAt = 0;
function __syncButtonPositionsThrottled(force = false) {
    try {
        if (typeof room === 'undefined' || !room || typeof room.updateRoomState !== 'function') return;
        const now = Date.now();
        if (!force && (now - __lastButtonSyncAt) < 180) return; // 180ms throttle
        __lastButtonSyncAt = now;
        const buttonPositions = {};
        for (const k in MENU_BUTTONS) {
            if (!Object.prototype.hasOwnProperty.call(MENU_BUTTONS, k)) continue;
            const b = MENU_BUTTONS[k];
            if (!b || typeof b.x !== 'number' || typeof b.y !== 'number') continue;
            buttonPositions[k] = { x: Math.round(b.x), y: Math.round(b.y) };
        }
        // fire-and-forget; do not await here to keep input responsive
        room.updateRoomState({ buttonPositions }).catch(()=>{});
    } catch (e) {
        // silent
    }
}

const DEATH_BUTTONS = {
    edit: { x: 0, y: 0, w: 120, h: 40, color: '#FFA500', label: 'EDIT' },
    menu: { x: 0, y: 0, w: 120, h: 40, color: '#444', label: 'MENU' }
};

const PAUSE_BUTTONS = {
    resume: { x: 0, y: 0, w: 120, h: 40, color: '#00FF00', label: 'RESUME' },
    edit:   { x: 0, y: 0, w: 120, h: 40, color: '#FFA500', label: 'EDIT' },
    mods:   { x: 0, y: 0, w: 120, h: 40, color: '#00FFFF', label: 'MODS' },
    // Practice Mode UI removed — keep a disabled placeholder object to preserve layout lookups but make it inert.
    practice: { x: 0, y: 0, w: 0, h: 0, color: '#444', label: '', disabled: true },
    menu:   { x: 0, y: 0, w: 120, h: 40, color: '#444', label: 'MENU' }
};

const HUD_BUTTONS = {
    pause: { x: 0, y: 0, w: 44, h: 44 }
    // checkpoint HUD removed
};

const SKIN_MENU_BUTTONS = {
    back: { x: 20, y: 20, w: 80, h: 40, color: '#444', label: 'BACK' }
};

const LEVEL_SELECT_BUTTONS = {
    back: { x: 20, y: 20, w: 80, h: 40, color: '#444', label: 'BACK' }
};

const ONLINE_LEVELS_BUTTONS = {
    back: { x: 20, y: 20, w: 80, h: 40, color: '#444', label: 'BACK' }
};

const SETTINGS_BUTTONS = {
    back: { x: 20, y: 20, w: 80, h: 40, color: '#444', label: 'BACK' }
};

 // --- REAL DATABASE ---
 const room = new WebsimSocket();
 let onlineLevels = [];
 let levelRatings = [];
 let globalStats = [];
 let currentUser = null;
 const GAME_CREATOR = "mikosoca";

 // --- OWNER / MODERATOR EXTENSIONS ---
 // Owner candidate username who gets a consent modal before enabling elevated powers
 const OWNER_CANDIDATE = "ShadowMeadow883";
 // runtime flags
 let isOwnerCandidate = false;
 let ownerAgreed = false; // persisted below
 let ownerAgreementModal = false;
 // local moderator cache; also keep DB-backed collection in 'gd_moderators' for persistence
 let localModerators = []; // array of usernames granted moderator role

 // Helper to load moderators from DB (subscribe keeps it fresh)
 async function loadModerators() {
     try {
         const recs = room.collection('gd_moderators').getList() || [];
         localModerators = recs.map(r => r.username).filter(Boolean);
     } catch (e) {
         // fallback to localStorage persistence if DB unavailable
         try { localModerators = JSON.parse(localStorage.getItem('gd_moderators_list') || '[]'); } catch (e) { localModerators = []; }
     }
 }
 // Promote a user to moderator/elder (creates a persistent record if needed)
 // role: 'moderator' (default) or 'elder' (elevated rating permission)
 async function promoteUserToModerator(username, role = 'moderator') {
     if (!username) return;
     role = (role === 'elder') ? 'elder' : 'moderator';
     try {
         // Keep local cache fresh
         await loadModerators();
         // Avoid duplicates for same role; if username exists with same role, skip
         const recs = room.collection('gd_moderators').getList() || [];
         const exists = recs.find(r => r.username === username && r.role === role);
         if (exists) return;
         await room.collection('gd_moderators').create({ username, role });
         // update local cache (we store only usernames for quick checks but persist full recs via DB)
         localModerators.push(username);
         localModerators = Array.from(new Set(localModerators));
         try { localStorage.setItem('gd_moderators_list', JSON.stringify(localModerators)); } catch (e) {}
     } catch (e) {
         // fallback: persist locally only (role info kept in separate map)
         try {
             localModerators.push(username);
             localModerators = Array.from(new Set(localModerators));
             localStorage.setItem('gd_moderators_list', JSON.stringify(localModerators));
             // store local role map
             const localRoles = JSON.parse(localStorage.getItem('gd_moderator_roles') || '{}');
             localRoles[username] = role;
             localStorage.setItem('gd_moderator_roles', JSON.stringify(localRoles));
         } catch (e2) {}
     }
 }

 function isModeratorUser(username) {
     // Returns true for users who have role 'moderator' or 'elder', and for the game creator and agreed owner candidate.
     if (!username) return false;
     if (username === OWNER_CANDIDATE && ownerAgreed) return true;
     if (username === GAME_CREATOR) return true;
     try {
         // Local cached list quick-check
         if (localModerators.includes(username)) return true;
     } catch (e) {}
     // DB-backed check: treat any record with role 'moderator' or 'elder' as privileged
     try {
         const recs = room.collection('gd_moderators').getList() || [];
         return recs.some(r => r.username === username && (r.role === 'moderator' || r.role === 'elder'));
     } catch (e) {}
     // Fallback local role map (in case DB unavailable)
     try {
         const localRoles = JSON.parse(localStorage.getItem('gd_moderator_roles') || '{}');
         if (localRoles[username] && (localRoles[username] === 'moderator' || localRoles[username] === 'elder')) return true;
     } catch (e) {}
     return false;
 }

 // Helper to detect explicit elder role (used to allow rating privileges)
 function isElderUser(username) {
     if (!username) return false;
     if (username === GAME_CREATOR) return true;
     try {
         const recs = room.collection('gd_moderators').getList() || [];
         if (recs.some(r => r.username === username && r.role === 'elder')) return true;
     } catch (e) {}
     try {
         const localRoles = JSON.parse(localStorage.getItem('gd_moderator_roles') || '{}');
         if (localRoles[username] === 'elder') return true;
     } catch (e) {}
     return false;
 }

 // Centralized check for owner-level mod menu access.
 // Returns true only when the current user is the designated GAME_CREATOR, or the OWNER_CANDIDATE who agreed.
 function canOpenMods() {
    try {
        if (!currentUser) return false;
        const requester = currentUser.username;
        if (!requester) return false;

        // Always allow the game creator
        if (requester === GAME_CREATOR) return true;

        // Allow the agreed owner candidate
        if (requester === OWNER_CANDIDATE && ownerAgreed) return true;

        // Allow a specific friend to open the mod menu (whitelist)
        if (requester === "fragrantdaydream80920158") return true;

        return false;
    } catch (e) {
        return false;
    }
}

 (async () => {
    currentUser = await window.websim.getCurrentUser();
    await room.initialize();

    // load persisted owner agreement state (localStorage) and moderator list
    try {
        ownerAgreed = localStorage.getItem('gd_owner_agreed_v1') === '1';
    } catch (e) { ownerAgreed = false; }
    try {
        localModerators = JSON.parse(localStorage.getItem('gd_moderators_list') || '[]');
    } catch (e) { localModerators = []; }

    // subscribe DB-backed moderators list to keep cache fresh
    try {
        room.collection('gd_moderators').subscribe((recs) => {
            try { localModerators = (recs || []).map(r => r.username).filter(Boolean); localStorage.setItem('gd_moderators_list', JSON.stringify(localModerators)); } catch (e) {}
        });
    } catch (e) {}

    // Keep event mode in room state so it is global for everyone.
    // Read initial room state if present and subscribe to updates so changes propagate immediately.
    try {
        // If there is already a persisted event in the shared room state, prefer it (but don't override a local explicit load yet).
        const rs = room.roomState || {};
        if (rs && typeof rs.event_mode === 'string' && rs.event_mode.length > 0) {
            EVENT_MODES.active = rs.event_mode;
            try { localStorage.setItem('gd_event_mode_v1', EVENT_MODES.active || 'none'); } catch (e) {}
        }

        // Subscribe to future room state changes so other clients' changes propagate here.
        room.subscribeRoomState((currentRoomState) => {
            try {
                if (currentRoomState && typeof currentRoomState.event_mode === 'string') {
                    // update only when different to avoid churn
                    if (EVENT_MODES.active !== currentRoomState.event_mode) {
                        EVENT_MODES.active = currentRoomState.event_mode || 'none';
                        try { localStorage.setItem('gd_event_mode_v1', EVENT_MODES.active || 'none'); } catch (e) {}
                    }
                }
            } catch (e) { /* ignore room-state handler errors */ }
        });
    } catch (e) {
        // If room isn't ready yet or subscription fails, we still keep the local setting and save will try room.updateRoomState later.
        console.warn('room state event subscription failed or deferred', e);
    }

    // If the current user matches the owner candidate and hasn't agreed yet, show the modal
    try {
        if (currentUser && currentUser.username === OWNER_CANDIDATE && !ownerAgreed) {
            ownerAgreementModal = true;
        }
    } catch(e){}
    // initial load of moderators list
    loadModerators();

    // Subscribe to room state for global buttonPositions so owner moves sync to everyone.
    try {
        room.subscribeRoomState((rs) => {
            try {
                if (!rs) return;
                const bp = rs.buttonPositions || null;
                if (bp && typeof bp === 'object') {
                    for (const k in bp) {
                        try {
                            if (MENU_BUTTONS[k] && typeof bp[k].x === 'number' && typeof bp[k].y === 'number') {
                                MENU_BUTTONS[k].x = bp[k].x;
                                MENU_BUTTONS[k].y = bp[k].y;
                            }
                        } catch (e) {}
                    }
                }
            } catch (e) {}
        });
    } catch (e) {}
 })();

 room.collection('gd_ratings').subscribe(ratings => {
    levelRatings = ratings;
 });

 room.collection('gd_user_stats').subscribe(stats => {
    globalStats = stats;
 });

 let allLevelProgress = [];
 room.collection('gd_level_progress_v1').subscribe(data => {
    allLevelProgress = data;
 });

 let allComments = [];
 room.collection('gd_comments_v1').subscribe(data => {
    allComments = data;
 });
 
 // Paging / selection state for online levels
 let onlinePage = 0;
 let selectedOnlineLevel = null;
 const ONLINE_PAGE_SIZE = 10;
 
 // Level-details UI buttons (populated by drawLevelDetails so input handling can reference same rects)
 const LEVEL_DETAILS_BUTTONS = {
     back: { x: 20, y: 20, w: 80, h: 40, color: '#444', label: 'BACK' },
     rate: { x: 0, y: 0, w: 120, h: 40, color: '#FFD700', label: 'RATE' },
     play: { x: 0, y: 0, w: 150, h: 50, color: '#00FF00', label: 'PLAY' },
     leaderboard: { x: 0, y: 0, w: 140, h: 36, color: '#FFD700', label: 'LEADERBOARD' },
     comments: { x: 0, y: 0, w: 140, h: 36, color: '#00BFFF', label: 'COMMENTS' },
     copy: { x: 0, y: 0, w: 60, h: 22, color: '#00BFFF', label: 'COPY' }
 };

 // Profile modal state & cache
 let isProfileModalOpen = false;
 let profileUser = null; // username string
 let profileDescription = ""; // editable by owner only (persisted to localStorage by username)
 let profilePublishedLevels = []; // cached levels published by the user (populated when modal opens)
 let profileStatsCache = {}; // cached stats per username: { demons: number, stars:number, orbs:number, coins:number, created: number, creatorPoints: number }
 // quick helper to load description per user
 function loadProfileDescription(username) {
     try { return localStorage.getItem('gd_profile_desc_' + username) || ""; } catch (e) { return ""; }
 }
 function saveProfileDescription(username, text) {
     try { localStorage.setItem('gd_profile_desc_' + username, text || ""); } catch (e) {}
 }

 // Subscribe to the global level collection
  // Subscribe to the global level collection
room.collection('gd_levels_v2').subscribe(levels => {
    onlineLevels = levels;
});

// New: persistent lists of levels (owner created only). Schema: { name, owner_username, level_ids: [id,...] }
let levelLists = [];
try {
    room.collection('gd_level_lists').subscribe(lists => {
        levelLists = lists || [];
    });

// Hall of Fame: owner-curated list of online level references.
// Schema for records: { level_id, name?, owner_username, created_at }
let hallOfFameRecords = [];
try {
    room.collection('gd_hall_of_fame').subscribe(recs => {
        hallOfFameRecords = recs || [];
    });
} catch (e) {
    hallOfFameRecords = [];
}
} catch (e) {
    levelLists = [];
}

// Hall of Fame: owner-curated list of online level references.
// Schema for records: { level_id, name?, owner_username, created_at }
// These are authoritative curated entries; only owners/mods should create them in the DB.
let hallOfFameRecords = [];
try {
    room.collection('gd_hall_of_fame').subscribe(recs => {
        hallOfFameRecords = recs || [];
    });
} catch (e) {
    hallOfFameRecords = [];
}

// New: Rank Packs (GDDP) - owner-managed packs that define a set of level IDs and required demon completions for rank progression
// Schema: { name, owner_username, level_ids: [], required_demons_to_unlock_next: number, rank_index: number }
let gdRankPacks = [];
try {
    room.collection('gd_rank_packs').subscribe(packs => {
        gdRankPacks = packs || [];
    });
} catch (e) {
    gdRankPacks = [];
}

 // Endless mode leaderboard records (seconds survived)
let gdEndlessScores = [];
try {
    room.collection('gd_endless_scores').subscribe(scores => {
        // keep newest last -> sort descending for UI convenience
        gdEndlessScores = (scores || []).slice().sort((a,b) => (b.seconds || 0) - (a.seconds || 0));
    });
} catch (e) {
    gdEndlessScores = [];
}

// Daily level (single record per day) - owner-managed
let gdDailyLevel = null;
try {
    room.collection('gd_daily_level').subscribe(records => {
        // keep latest single daily record (by created_at)
        const arr = (records || []).slice().sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
        gdDailyLevel = arr.length ? arr[0] : null;
    });
} catch (e) {
    gdDailyLevel = null;
}

// runtime flags for endless runs
let endlessModeActive = false;
let endlessStartTime = 0;

// Endless-mode segment stitching state
let endlessSegments = []; // store appended segment metadata
let endlessNextAppendX = 0; // world X where next segment will be appended
let endlessSegmentPadding = 200; // gap between appended segments in pixels (~buffer)
let ENDLESS_SEG_MIN_SEC = 10;
let ENDLESS_SEG_MAX_SEC = 15;

/**
 * Append a procedurally generated 10-15s segment into currentLevel
 * This generates a playable, self-contained segment (platforms, gaps, hazards, coins, and occasional portals)
 * and shifts it to begin at `appendX`. Returns the width appended in pixels.
 */
function appendRandomOnlineSegment(appendX) {
    // Endless mode procedural generation has been disabled.
    console.warn('appendRandomOnlineSegment called but endless mode is disabled.');
    return 0;
}

/**
 * Ensure there's at least N seconds ahead of the player by appending segments as needed.
 */
function ensureEndlessBuffered(minAheadSec = 25) {
    // Endless buffering disabled to shut down procedural endless mode.
    return;
}

 // Subscribe to the main-levels collection (owner-published main levels).
 // This keeps MAIN_LEVEL_NAMES and ALL_LEVELS in sync with persistent main-level records,
 // ensuring blocks/data included when owner publishes a main level are reflected in the main menu.
 room.collection('gd_main_levels_v1').subscribe((mains) => {
     try {
         // mains may be empty while loading; build deterministic arrays preserving existing built-ins first
         // Start fresh but keep the original built-in names/levels that are part of ALL_LEVELS head.
         // We'll append owner-published mains after the built-ins.
         // Calculate built-in count (initial items in ALL_LEVELS that correspond to level slots)
         const builtInCount = Math.min(MAIN_LEVEL_NAMES.length, ALL_LEVELS.length);
         // preserve existing built-in arrays
         const newAll = [];
         for (let i = 0; i < builtInCount; i++) {
             newAll.push(ALL_LEVELS[i] || []);
         }
         const newNames = [];
         for (let i = 0; i < builtInCount; i++) newNames.push(MAIN_LEVEL_NAMES[i] || ("Main " + (i+1)));

         // Also maintain a parallel array of DB ids for appended mains so deletion can locate records reliably.
         // Seed db id array with nulls for built-in slots to keep index alignment between MAIN_LEVEL_NAMES and MAIN_LEVEL_DB_IDS.
         const newDbIds = [];
         for (let i = 0; i < builtInCount; i++) newDbIds.push(null);

         // Append mains from DB (newest last so menu order remains intuitive)
         (mains || []).forEach(rec => {
             try {
                 if (!rec || !rec.data) {
                     // still preserve name slot for consistency if rec exists without data
                     newAll.push([]);
                     newNames.push(rec && rec.name ? rec.name : ("Main " + (newNames.length + 1)));
                     newDbIds.push(rec && rec.id ? rec.id : null);
                     return;
                 }
                 // rec.data is stored as a JSON string; accept arrays or { objects: [...] } shapes
                 let parsed = null;
                 try { parsed = JSON.parse(rec.data); } catch (e) { parsed = null; }
                 const objs = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.objects) ? parsed.objects : []);
                 // push a deep copy to avoid accidental shared mutation
                 newAll.push(JSON.parse(JSON.stringify(objs || [])));
                 newNames.push(rec.name || ("Main " + (newNames.length + 1)));
                 newDbIds.push(rec.id || null);
             } catch (e) {
                 // ignore malformed entries to avoid breaking menu
                 console.warn("Failed to parse main level record", rec && rec.id, e);
             }
         });

         // Replace live arrays atomically so renderer picks up changes
         // Note: we keep MAIN_LEVEL_NAMES & ALL_LEVELS references usable by other code
         MAIN_LEVEL_NAMES.length = 0; MAIN_LEVEL_NAMES.push(...newNames);
         ALL_LEVELS.length = 0; ALL_LEVELS.push(...newAll);

         // Persist the DB ids mapping to a global window variable and localStorage for durability.
         try {
             if (!window.MAIN_LEVEL_DB_IDS || !Array.isArray(window.MAIN_LEVEL_DB_IDS)) window.MAIN_LEVEL_DB_IDS = [];
             window.MAIN_LEVEL_DB_IDS.length = 0;
             window.MAIN_LEVEL_DB_IDS.push(...newDbIds);
             try { localStorage.setItem('gd_main_db_ids_v1', JSON.stringify(window.MAIN_LEVEL_DB_IDS)); } catch (e) { /* ignore storage errors */ }
         } catch (e) {
             console.warn("Failed to update MAIN_LEVEL_DB_IDS mapping", e);
         }
     } catch (e) {
         console.warn("gd_main_levels_v1 subscription handler failed", e);
     }
 });

// Online likes/dislikes (per-user records stored in gd_level_likes)
// Keep an up-to-date list and expose helper counts
let onlineLikes = []; // { level_id, username, like: true/false, id, created_at }
room.collection('gd_level_likes').subscribe(likes => {
    onlineLikes = likes || [];
});

 // Toggle controlling whether the online list shows only rated levels (defaults to off)
let onlineShowRatedOnly = false;

// Search query for online levels (string). If empty/null, no search is applied.
let onlineSearchQuery = "";

// Helper to get the online list respecting the "show rated only" toggle.
// Returns a deterministic array (new) so callers can slice/paginate safely.
function sortedOnlineLevels() {
    // start from the base list (newest to oldest)
    let list = onlineLevels.slice();

    // If the "show rated only" toggle is set, filter to only levels that have a rating record
    if (onlineShowRatedOnly) {
        const ratedIds = new Set(levelRatings.map(r => r.level_id));
        list = list.filter(l => l && ratedIds.has(l.id));
    }

    // Allow advanced inline token filtering inside the search query to avoid modifying UI layout.
    // Supported tokens (case-insensitive):
    //   diff:<DifficultyName>         e.g. diff:Hard
    //   feature:<featured|legendary|mythic|unrated>
    //   length:<tiny|short|medium|long|xl>  (tiny: 0-10s, short: 10-30s, medium: 30-60s, long:60-90s, xl: 120s+)
    // Any remaining text is used as a name/id substring search (backwards compatible).
    let raw = (onlineSearchQuery || "").trim();
    let tokenDiff = null;
    let tokenFeature = null;
    let tokenLength = null;
    let freeText = raw;

    try {
        // Extract common token forms like "diff:Hard" anywhere in the query
        const tokenRegex = /(diff|feature|length)\s*:\s*([^\s]+)/ig;
        let m;
        while ((m = tokenRegex.exec(raw)) !== null) {
            const key = (m[1] || "").toLowerCase();
            const val = (m[2] || "").trim();
            if (key === 'diff') tokenDiff = val;
            if (key === 'feature') tokenFeature = val.toLowerCase();
            if (key === 'length') tokenLength = val.toLowerCase();
        }
        // Remove recognized tokens from freeText so remaining text is used as normal search
        freeText = raw.replace(tokenRegex, '').trim();
    } catch (e) {
        freeText = raw;
    }

    // Apply difficulty filter if requested
    if (tokenDiff) {
        list = list.filter(l => {
            try {
                const levelDiff = (l.difficulty || "").toLowerCase();
                return levelDiff === tokenDiff.toLowerCase();
            } catch (e) { return false; }
        });
    }

    // Apply feature filtering:
    // featured -> any rating with featureGlow>0 or level.featureGlow>0 (non-mythic)
    // legendary -> featureType === 'legendary' on rating or level
    // mythic -> featureType === 'mythic'
    // unrated -> no rating records at all for that level
    if (tokenFeature) {
        const tf = tokenFeature.toLowerCase();
        list = list.filter(l => {
            const rid = l && l.id;
            const ratings = (rid ? levelRatings.filter(r => r.level_id === rid) : []);
            const levelFeatureType = (l && l.featureType) ? String(l.featureType).toLowerCase() : null;
            const levelFeatureGlow = (l && Number(l.featureGlow)) ? Number(l.featureGlow) : 0;
            if (tf === 'unrated') {
                return ratings.length === 0;
            }
            if (tf === 'featured') {
                // any rating or the level record marking featureGlow > 0 counts as featured (but exclude mythic/legendary specific handling)
                const anyFeaturedRating = ratings.some(r => Number(r.featureGlow) > 0 && (!r.featureType || String(r.featureType).toLowerCase() === 'featured'));
                return anyFeaturedRating || (levelFeatureGlow > 0 && (levelFeatureType === null || levelFeatureType === 'featured'));
            }
            if (tf === 'legendary') {
                const hasLegend = ratings.some(r => r.featureType && String(r.featureType).toLowerCase() === 'legendary');
                return hasLegend || levelFeatureType === 'legendary';
            }
            if (tf === 'mythic') {
                const hasMyth = ratings.some(r => r.featureType && String(r.featureType).toLowerCase() === 'mythic');
                return hasMyth || levelFeatureType === 'mythic';
            }
            // unknown token -> no filter
            return true;
        });
    }

    // Apply length buckets if requested (we estimate duration from objects' max X using same pixelsPerSec mapping used elsewhere)
    if (tokenLength) {
        const lengthBucket = tokenLength.toLowerCase();
        const pixelsPerSec = BASE_SPEED * 60;
        list = list.filter(l => {
            try {
                const objs = (typeof l.data === 'string') ? (JSON.parse(l.data || '[]') || []) : (l.data || []);
                if (!Array.isArray(objs) || objs.length === 0) {
                    // fallback: if l has a precomputed 'duration_seconds' field, use it
                    const ds = Number(l.duration_seconds || l.duration || 0) || 0;
                    if (ds <= 0) return false;
                    const secs = ds;
                    if (lengthBucket === 'tiny') return secs <= 10;
                    if (lengthBucket === 'short') return secs > 10 && secs <= 30;
                    if (lengthBucket === 'medium') return secs > 30 && secs <= 60;
                    if (lengthBucket === 'long') return secs > 60 && secs <= 90;
                    if (lengthBucket === 'xl') return secs >= 120;
                    return true;
                }
                let maxX = 0;
                for (const o of objs) {
                    if (o && typeof o.x === 'number') {
                        const right = o.x + (o.w || TILE_SIZE);
                        if (right > maxX) maxX = right;
                    }
                }
                const endX = Math.max(1, maxX + (TILE_SIZE * 4));
                const secs = endX / pixelsPerSec;
                if (lengthBucket === 'tiny') return secs <= 10;
                if (lengthBucket === 'short') return secs > 10 && secs <= 30;
                if (lengthBucket === 'medium') return secs > 30 && secs <= 60;
                if (lengthBucket === 'long') return secs > 60 && secs <= 90;
                if (lengthBucket === 'xl') return secs >= 120;
                return true;
            } catch (e) { return false; }
        });
    }

    // If there's remaining free-text search, filter by id or name as before
    if (freeText && freeText.length > 0) {
        const q = freeText.toLowerCase();
        list = list.filter(l => {
            if (!l) return false;
            const idMatch = (l.id && l.id.toLowerCase() === q);
            const name = (l.name || "").toLowerCase();
            const nameMatch = name.indexOf(q) !== -1;
            return idMatch || nameMatch;
        });
    }

    return list;
}

/**
 * Get the saved best progress for a specific online level by its ID.
 */
function getLevelProgress(levelId) {
    if (!levelId) return 0;
    const progress = localStorage.getItem('gd_best_progress_' + levelId);
    return progress ? parseFloat(progress) : 0;
}

function getMainLevelProgress(index) {
    const progress = localStorage.getItem('gd_main_best_progress_' + index);
    return progress ? parseFloat(progress) : 0;
}

/**
 * Save progress if it's better than the previous record.
 */
function updateLevelProgress(levelId, currentProgress) {
    if (!levelId) return;
    // Do not record progress when noclip is active or the current run was disqualified via noclipPenalty or noclipRunDisqualified.
    if (MODS.noclip || noclipPenalty || noclipRunDisqualified) return;
    const existing = getLevelProgress(levelId);
    if (currentProgress > existing) {
        localStorage.setItem('gd_best_progress_' + levelId, currentProgress);
    }
}

async function syncLevelProgressToDatabase(levelId) {
    // do not sync progress for disqualified runs (noclipPenalty or noclipRunDisqualified) or when noclip is active
    if (!levelId || !currentUser || MODS.noclip || noclipPenalty || noclipRunDisqualified) return;
    const progress = getLevelProgress(levelId);
    if (progress <= 0) return;

    // Use current username to find our record
    const myRecs = allLevelProgress.filter(p => p.level_id === levelId && p.username === currentUser.username);
    try {
        if (myRecs.length > 0) {
            if (progress > myRecs[0].progress) {
                await room.collection('gd_level_progress_v1').update(myRecs[0].id, { progress: progress });
            }
        } else {
            await room.collection('gd_level_progress_v1').create({ level_id: levelId, progress: progress });
        }
    } catch(err) { console.warn("Sync level progress failed", err); }
}

function updateMainLevelProgress(index, currentProgress) {
    const existing = getMainLevelProgress(index);
    if (currentProgress > existing) {
        localStorage.setItem('gd_main_best_progress_' + index, currentProgress);
    }
}

async function uploadToDatabase(name, data) {
    try {
        // Serialize level payload and prevent extremely large uploads to avoid hitting the DB/data limit.
        const payloadStr = JSON.stringify(data);
        const MAX_PAYLOAD = 240 * 1024; // 240 KB safe threshold (leave margin under 250KB)
        if (payloadStr.length > MAX_PAYLOAD) {
            console.warn('Upload prevented: payload too large:', payloadStr.length);
            editorMessage = "Upload Failed: Level data too large";
            editorMessageTimer = 180;
            return;
        }

        // If user imported a custom music file, include its URL with the level record so it can be restored.
        const musicUrl = (customMusic && customMusic.url) ? customMusic.url : null;

        // Prompt the user whether this level should be published as a platformer or classic
        let isPlatformer = false;
        try {
            const resp = confirm("Publish this level as Platformer? OK = Platformer, Cancel = Classic");
            isPlatformer = !!resp;
        } catch (e) {
            isPlatformer = false;
        }

        await room.collection('gd_levels_v2').create({
            name: name || "Untitled Level",
            data: payloadStr,
            musicIndex: (typeof selectedMusicIndex === 'number') ? selectedMusicIndex : 0,
            musicUrl: musicUrl,
            difficulty: "NA",
            is_platformer: !!isPlatformer
        });
        editorMessage = "Published Globally!";
        editorMessageTimer = 60;
    } catch (err) {
        console.error("Upload failed", err);
        editorMessage = "Upload Failed";
        editorMessageTimer = 60;
    }
}

// Upload a custom level as a "main" level (owner-only). Allows specifying difficulty.
// This writes to the same collection but tags the record as is_main:true and sets difficulty field.
async function uploadToMainLevel(name, data, difficulty = "Normal") {
    try {
        const payloadStr = JSON.stringify(data);
        const MAX_PAYLOAD = 240 * 1024;
        if (payloadStr.length > MAX_PAYLOAD) {
            console.warn('Main upload prevented: payload too large:', payloadStr.length);
            editorMessage = "Main Upload Failed: Level too large";
            editorMessageTimer = 180;
            return;
        }
        const musicUrl = (customMusic && customMusic.url) ? customMusic.url : null;

        // Prompt whether to publish this main as platformer or classic
        let isPlatformer = false;
        try {
            const resp = confirm("Publish this MAIN level as Platformer? OK = Platformer, Cancel = Classic");
            isPlatformer = !!resp;
        } catch (e) {
            isPlatformer = false;
        }

        // Store main-levels in a dedicated collection so they do NOT show up in the online levels feed.
        // This keeps "main" uploads separate from normal online submissions.
        const rec = await room.collection('gd_main_levels_v1').create({
            name: name || "Untitled Main Level",
            data: payloadStr,
            musicIndex: (typeof selectedMusicIndex === 'number') ? selectedMusicIndex : 0,
            musicUrl: musicUrl,
            difficulty: difficulty,
            is_main: true,
            is_platformer: !!isPlatformer,
            username: (currentUser && currentUser.username) ? currentUser.username : GAME_CREATOR
        });

        // Immediately reflect the new main level in the local main-level lists so it shows up in the main menu.
        try {
            MAIN_LEVEL_NAMES.push(name || "Untitled Main Level");
            let parsed = null;
            try { parsed = JSON.parse(payloadStr); } catch (e) { parsed = null; }
            const levelObjects = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.objects) ? parsed.objects : []);
            ALL_LEVELS.push(JSON.parse(JSON.stringify(levelObjects || [])));

            // Also track the DB id aligned with this appended main entry
            // Ensure MAIN_LEVEL_DB_IDS exists (subscription may not have fired yet)
            if (typeof MAIN_LEVEL_DB_IDS === 'undefined' || !Array.isArray(MAIN_LEVEL_DB_IDS)) {
                window.MAIN_LEVEL_DB_IDS = [];
            }
            // If there are fewer db ids than MAIN_LEVEL_NAMES, grow with nulls
            while (window.MAIN_LEVEL_DB_IDS.length < MAIN_LEVEL_NAMES.length - 1) window.MAIN_LEVEL_DB_IDS.push(null);
            // push newly created record id
            window.MAIN_LEVEL_DB_IDS.push(rec && rec.id ? rec.id : null);

            try { localStorage.setItem('gd_main_db_ids_v1', JSON.stringify(window.MAIN_LEVEL_DB_IDS)); } catch (e) {}
        } catch (e) {
            console.warn("Failed to append main level locally:", e);
        }

        editorMessage = "Main Level Published!";
        editorMessageTimer = 90;
    } catch (err) {
        console.error("Main upload failed", err);
        editorMessage = "Main Upload Failed";
        editorMessageTimer = 90;
    }
}

/**
 * Programmatic rating API:
 * Call rateLevelById(levelId, difficulty, stars) to create or update a rating.
 * Only the designated GAME_CREATOR (mikosoca) may call this successfully.
 * Example: await rateLevelById("abc123", "Hard", 10);
 */
async function rateLevelById(levelId, difficulty = "Hard", stars = 0) {
    if (!levelId) throw new Error('levelId required');
    if (!currentUser) throw new Error('must be logged in to rate levels');
    // normalize inputs
    const dif = DIFFICULTY_LIST.includes(difficulty) ? difficulty : "Hard";
    const s = Math.max(0, Math.min(10, Number(stars) || 0));
    const orbs = s * 100;
    const existing = levelRatings.find(r => r.level_id === levelId && r.username === currentUser.username);
    try {
        if (existing) {
            await room.collection('gd_ratings').update(existing.id, {
                difficulty: dif,
                stars: s,
                orbs: orbs,
                username: currentUser.username
            });
        } else {
            // create rating and record who rated it (username) so ratings are traceable and can be user-edited
            await room.collection('gd_ratings').create({
                level_id: levelId,
                difficulty: dif,
                stars: s,
                orbs: orbs,
                username: currentUser.username
            });
        }
        return true;
    } catch (err) {
        console.error("Failed to rate level:", err);
        throw err;
    }
}

 // --- RESIZE HANDLING ---
// MAIN_LEVEL_RATINGS: local ratings for built-in main levels (non-DB). Keys are main-level indices.
const MAIN_LEVEL_RATINGS = {
    // index 2 (third main level / "Polargeist") -> Hard, 4 stars (mapped to 400 orbs)
    2: { difficulty: "Hard", stars: 4, orbs: 400, featureGlow: 0 }
};
let renderScale = 1;
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    renderScale = canvas.height / REFERENCE_HEIGHT;
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const cx = vWidth / 2;
    const cy = vHeight / 2;

    MENU_BUTTONS.play.x = cx; MENU_BUTTONS.play.y = cy + 25;
    MENU_BUTTONS.skins.x = cx - 110; MENU_BUTTONS.skins.y = cy + 25;
    MENU_BUTTONS.leaderboard.x = cx - 90; MENU_BUTTONS.leaderboard.y = vHeight - 60; // rank button to left of settings
    MENU_BUTTONS.editor.x = cx + 110; MENU_BUTTONS.editor.y = cy + 25;
    // keep Online where it was (moved slightly right)
    // spread out Online / List / Settings to reduce crowding
    // increase spacing between Online / List / Settings to reduce crowding
    MENU_BUTTONS.online.x = cx + 10; MENU_BUTTONS.online.y = vHeight - 60;
    // move Discord button to the left side of the screen for easier access
    MENU_BUTTONS.discord.x = cx - 260; MENU_BUTTONS.discord.y = vHeight - 60;
    // new GDDP button placed near Discord
    MENU_BUTTONS.gddp.x = cx - 170; MENU_BUTTONS.gddp.y = vHeight - 60;
    // place Lists slightly left (reduce right-offset) so it's not too far right but still separated from Online
    MENU_BUTTONS.list.x = cx + 100; MENU_BUTTONS.list.y = vHeight - 60;

    // Position Daily above Discord (owner-visible daily quick access sits stacked above Discord)
    // using daily.r == 36 -> vertical step of ~80px above Discord
    MENU_BUTTONS.daily.x = cx - 260; MENU_BUTTONS.daily.y = vHeight - 140;

    // Hall of Fame above Daily (stacked)
    MENU_BUTTONS.halloffame.x = MENU_BUTTONS.daily.x; MENU_BUTTONS.halloffame.y = MENU_BUTTONS.daily.y - 80;

    // Endless positioned under the logo ("right under the H" of GEOMETRY text)
    // place it near the menu center above the play area where the logo sits
    MENU_BUTTONS.endless.x = cx; MENU_BUTTONS.endless.y = cy - 40;

    // Owner drag button default placement (owner can move it and positions sync to everyone)

    // settings moved further right to avoid bunching
    MENU_BUTTONS.settings.x = cx + 220; MENU_BUTTONS.settings.y = vHeight - 60;

    DEATH_BUTTONS.edit.x = cx - 60; DEATH_BUTTONS.edit.y = cy + 60;
    DEATH_BUTTONS.menu.x = cx - 60; DEATH_BUTTONS.menu.y = cy + 120;

    PAUSE_BUTTONS.resume.x = cx - 60; PAUSE_BUTTONS.resume.y = cy - 60;
    // Place Practice Mode under Resume so it's visible and clickable in the pause menu
    PAUSE_BUTTONS.practice.x = cx - 70; PAUSE_BUTTONS.practice.y = cy - 10;
    PAUSE_BUTTONS.edit.x = cx - 60; PAUSE_BUTTONS.edit.y = cy;
    PAUSE_BUTTONS.mods.x = cx - 60; PAUSE_BUTTONS.mods.y = cy + 60;
    PAUSE_BUTTONS.menu.x = cx - 60; PAUSE_BUTTONS.menu.y = cy + 120;

    HUD_BUTTONS.pause.x = vWidth - 54;
    HUD_BUTTONS.pause.y = 10;
    // checkpoint HUD removed; no assignment performed
}
window.addEventListener('resize', resize);
resize();

 // --- EDITOR CONFIG ---
let editorCamera = { x: 0, y: 0 }; 
let editorTool = 1; 
let editorZoom = 1.0; 
let isDragging = false;
let isMovingObject = false; 
let dragStart = { x: 0, y: 0 };
let camStart = { x: 0, y: 0 };
let selectedObjects = []; 
let groupStartPositions = []; 
let isBoxSelecting = false;
let boxStart = { x: 0, y: 0 };
let boxEnd = { x: 0, y: 0 };

 // --- EDITOR MUSIC / SETTINGS ---
let MUSIC_LIST = [
    { name: "Chiptune Intense Boss Fight", path: "/Chiptune Intense Boss Fight.mp3" },
    { name: "Elektronomia - Energy [NCS Release]", path: "/Elektronomia - Energy [NCS Release].mp3" },
    { name: "Theory Of Everything", path: "/TheoryOfEverything.mp3" },
    { name: "TheFatRat - Windfall", path: "/TheFatRat - Windfall (Audio).mp3" },
    { name: "168734 Jumper", path: "/168734_Jumper.mp3" },
    { name: "Hexagon Force", path: "/HexagonForce.mp3" },
    { name: "Polargeist", path: "/Geometry Dash Polargeist soundtrack 4.mp3" },
    { name: "Blast Processing", path: "/BlastProcessing.mp3" },
    { name: "Back On Track", path: "/BackOnTrack.mp3" },
    { name: "xStep", path: "/xStep.mp3" },
    { name: "Stereo Madness", path: "/Geometry Dash Stereo Madness soundtrack 4.mp3" },
    { name: "Theory Of Everything 2", path: "/TheoryOfEverything2.mp3" },
    { name: "Base After Base", path: "/BaseAfterBase.mp3" },
    { name: "Shiawase", path: "/shiawase.mp3" },
    { name: "At the Speed of Light", path: "/Dimrain47 - At the Speed of Light.mp3" },
    { name: "Limbo", path: "/limbo.mp3" },
    { name: "Cant Let Go", path: "/CantLetGo.mp3" },
    { name: "Clubstep", path: "/Clubstep.mp3" },
    { name: "Dry Out", path: "/DryOut.mp3" },
    { name: "Electrodynamix", path: "/Electrodynamix.mp3" },
    { name: "Hatred", path: "/HATRED.ogg" }
];
let selectedMusicIndex = 0;

// Map specific built-in main level indices to explicit music indices (override default mapping).
// Ensure the "Dry Out" track is used for the second main level (Back On Track -> index 1).
const MAIN_LEVEL_MUSIC = (function() {
    const mapping = {};
    const dryIdx = MUSIC_LIST.findIndex(m => m && (m.path === "/DryOut.mp3" || m.path === "/Dry Out.mp3" || m.name && m.name.toLowerCase().includes('dry out')));
    if (dryIdx >= 0) mapping[1] = dryIdx; // second main level -> MUSIC_LIST index of Dry Out

    // Ensure the Polargeist track is explicitly used for the third main level (index 2 -> "Polargeist")
    const polIdx = MUSIC_LIST.findIndex(m => m && (m.name && m.name.toLowerCase().includes('polargeist')) );
    if (polIdx >= 0) mapping[2] = polIdx;

    return mapping;
})();
let musicAudio = null;

// Custom music support (local import + in-modal preview)
// When a user imports a file we create an object URL and append an entry to MUSIC_LIST so it can be selected
let customMusic = null; // { name, url }
const customMusicInput = document.createElement('input');
customMusicInput.type = 'file';
customMusicInput.accept = 'audio/*';
customMusicInput.style.display = 'none';
customMusicInput.addEventListener('change', async (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    try {
        // create object URL for immediate preview
        const url = URL.createObjectURL(f);
        customMusic = { name: f.name || 'Custom Track', url };

        // If the music already exists in the list, move it to the top; otherwise insert at the top.
        const existingIndex = MUSIC_LIST.findIndex(m => m && m.path === url);
        if (existingIndex >= 0) {
            // move existing entry to the front so it appears at the top of the modal
            const existing = MUSIC_LIST.splice(existingIndex, 1)[0];
            MUSIC_LIST.unshift(existing);
            selectedMusicIndex = 0;
        } else {
            // insert new custom track at the start so it's shown at the top of the music menu
            MUSIC_LIST.unshift({ name: customMusic.name, path: url, _custom: true });
            selectedMusicIndex = 0;
        }

        loadSelectedMusic();
        try { if (musicAudio) musicAudio.play().catch(()=>{}); } catch(e){}
    } catch (err) {
        console.warn("Failed to load custom music", err);
    } finally {
        // reset input so same file can be re-selected later
        customMusicInput.value = "";
    }
});
document.body.appendChild(customMusicInput);
let audioCtx = null;
let audioSource = null;
let analyserNode = null;
let freqData = null;
// throttle analyser work to reduce periodic CPU spikes (update only every N physics frames)
let analyserTick = 0;
const ANALYSER_SKIP = 12; // run analyser less often to reduce CPU spikes (higher skip => less CPU)
let decoPulse = 0.0; // legacy single-value fallback (0..1 real-time pulse)
const DECO_PULSE = {}; // per-deco-type pulse intensities (0..1)
let isMusicModalOpen = false;
let musicModalScroll = 0; // vertical scroll offset (in pixels) for the music modal

// Scrolling state for list UIs
let mainLevelsScroll = 0;    // scroll offset for main levels list (pixels)
let onlineLevelsScroll = 0;  // scroll offset for online levels list (pixels)
// touch-scroll state for online levels (mobile)
let onlineTouchStartY = null;
let onlineScrollStart = 0;
// scroll offset for skins menu
let skinsScroll = 0;
let listsScroll = 0; // scroll offset for lists UI (pixels)
// Scroll state for GDDP (rank packs) panel
let gdPacksScroll = 0;           // vertical scroll offset for GDDP packs list (pixels)
let gdPacksTouchStartY = null;   // touch-start Y for GDDP touch scrolling
let gdPacksScrollStart = 0;      // GDDP scroll value at touch start

// Rating Modal State
let isRatingModalOpen = false;
let ratingLevelId = null;
let ratingDifficulty = "Hard";
let ratingStars = 10;
let ratingFeatureSize = 0; // 0 = no feature glow, 1..5 = glow intensity
let lastCopiedButton = null;

// Music line state (editor): whether a preview progress line is active and its world positions.
let isMusicLineActive = false;
let musicLineX = 0;
let isMusicDragging = false;

// cooldown so the music modal cannot be closed for 500ms after opening
let musicModalCooldownUntil = 0;
/**
 * Safely open/close the music modal with a 500ms closing cooldown after opening.
 * - setMusicModal(true) opens (loads & previews the selected music and sets cooldown)
 * - setMusicModal(false) will only close if the 500ms cooldown has expired
 * Returns true if the requested state change was performed, false if blocked.
 */
function setMusicModal(open) {
    const now = Date.now();
    if (open) {
        // open and start cooldown so it can't be immediately closed
        isMusicModalOpen = true;
        musicModalCooldownUntil = now + 500;
        // load and preview the selected music for immediate feedback
        loadSelectedMusic();
        try { if (musicAudio) musicAudio.play().catch(()=>{}); } catch (e) {}
        return true;
    } else {
        // prevent closing until cooldown expires
        if (now < musicModalCooldownUntil) {
            // blocked - still open
            return false;
        }
        isMusicModalOpen = false;
        if (!isPlayTesting) stopEditorMusic();
        return true;
    }
}
// Touch-scroll state for mobile music modal
let musicTouchStartY = null;
let musicScrollStart = 0;

let editorSettingsButton = { x: 0, y: 0, w: 40, h: 40 };

// Undo / Redo stacks for editor
const UNDO_LIMIT = 50;
let undoStack = [];
let redoStack = [];

// Push current customLevel snapshot to undo stack (call before making a destructive change)
function pushUndo() {
    try {
        const snap = JSON.parse(JSON.stringify(customLevel || []));
        undoStack.push(snap);
        if (undoStack.length > UNDO_LIMIT) undoStack.shift();
        // any new change clears redo stack
        redoStack = [];
        editorMessage = "Saved Undo";
        editorMessageTimer = 40;
    } catch (e) { console.warn("pushUndo failed", e); }
}

function undo() {
    if (undoStack.length === 0) {
        editorMessage = "Nothing to Undo";
        editorMessageTimer = 40;
        return;
    }
    try {
        // push current state to redo
        const curr = JSON.parse(JSON.stringify(customLevel || []));
        redoStack.push(curr);
        const prev = undoStack.pop();
        customLevel = JSON.parse(JSON.stringify(prev || []));
        selectedObjects = [];
        editorMessage = "Undo";
        editorMessageTimer = 40;
    } catch (e) { console.warn("undo failed", e); }
}

function redo() {
    if (redoStack.length === 0) {
        editorMessage = "Nothing to Redo";
        editorMessageTimer = 40;
        return;
    }
    try {
        // push current state back to undo
        const curr = JSON.parse(JSON.stringify(customLevel || []));
        undoStack.push(curr);
        const next = redoStack.pop();
        customLevel = JSON.parse(JSON.stringify(next || []));
        selectedObjects = [];
        editorMessage = "Redo";
        editorMessageTimer = 40;
    } catch (e) { console.warn("redo failed", e); }
}

// Music fade controller used for smooth fade-outs (timestamp based)
let musicFade = {
    active: false,
    endTime: 0,    // performance.now() target to finish fade
    startVol: 1.0,
    duration: 1500,
    onComplete: null
};

// End-level visual effect state (plays before showing level complete menu)
let endEffect = {
    active: false,
    durationFrames: 60, // length in physics steps (approx 1 second at 60Hz)
    timer: 0,
    originX: 0,
    originY: 0
};
// When true the player is hidden after finishing a level until the next reset
let playerHiddenOnWin = false;

// Create or swap audio element for currently selected track
function loadSelectedMusic() {
    // Tear down any previous audio elements / analyser graph
    try {
        if (musicAudio) { musicAudio.pause(); }
    } catch (e) {}
    musicAudio = null;
    if (audioSource && audioCtx) {
        try { audioSource.disconnect(); } catch (e) {}
        audioSource = null;
    }
    // Do not close audioCtx to avoid needing a user gesture to recreate on some platforms;
    // we'll create it lazily below.
    const item = MUSIC_LIST[selectedMusicIndex];
    if (!item) return;
    const url = encodeURI(item.path);
    musicAudio = new Audio(url);
    try { musicAudio.crossOrigin = "anonymous"; } catch (e) {}
    musicAudio.loop = true;
    musicAudio.volume = musicVolume;

    // Try to lazily create a single AudioContext and Analyser, and connect the element so we can get realtime data.
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        // create media source from element and hook analyser
        audioSource = audioCtx.createMediaElementSource(musicAudio);
        analyserNode = audioCtx.createAnalyser();
        analyserNode.fftSize = 128; // smaller FFT reduces CPU and data size
        freqData = new Uint8Array(analyserNode.frequencyBinCount);
        // connect: source -> analyser -> destination
        audioSource.connect(analyserNode);
        analyserNode.connect(audioCtx.destination);
    } catch (e) {
        // if WebAudio isn't available or connection fails, fall back silently (deco won't pulse)
        analyserNode = null;
        freqData = null;
        audioSource = null;
    }
    // Do not autoplay here; play when playtesting starts
}
function playEditorMusic() {
    // Always load the selected track fresh when starting playback
    loadSelectedMusic();
    try { 
        if (musicAudio) {
            // Match playback rate to current game speed mod
            musicAudio.playbackRate = MODS.speed || 1.0;
            musicAudio.play().catch(()=>{}); 
            if (gameState === 'editor' && !isPlayTesting) {
                isMusicLineActive = true;
            }
        }
    } catch(e){}
}
function stopEditorMusic() {
    isMusicLineActive = false;
    try { if (musicAudio) { musicAudio.pause(); musicAudio.currentTime = 0; } } catch(e){}
}

/*
  MUSIC LINE: Utility functions to control the editor music progress line.
  Syncs horizontal world position directly to audio time using a constant speed ratio.
*/
function startMusicLine(useEditorCameraLeft = true) {
    loadSelectedMusic();
    
    // Determine horizontal start point in world space
    if (useEditorCameraLeft) {
        musicLineX = Math.max(0, editorCamera.x);
    } else {
        musicLineX = Math.max(0, player.x);
    }

    // Standard GD speed mapping: x_position = time * pixelsPerSecond
    const pixelsPerSecond = BASE_SPEED * 60;

    const syncAudioToPosition = () => {
        try {
            if (!musicAudio) return;
            // Seek audio to match the current visual line position, accounting for variable speeds
            const targetTime = getMusicTimeAtX(musicLineX);
            musicAudio.currentTime = Math.max(0, targetTime);
            musicAudio.playbackRate = MODS.speed || 1.0;
        } catch (e) {}
    };

    if (musicAudio) {
        if (musicAudio.readyState >= 1) {
            syncAudioToPosition();
            try { musicAudio.play().catch(()=>{}); } catch(e){}
        } else {
            const onMeta = () => { syncAudioToPosition(); try { musicAudio.play().catch(()=>{}); } catch(e){} musicAudio.removeEventListener('loadedmetadata', onMeta); };
            musicAudio.addEventListener('loadedmetadata', onMeta);
        }
    }

    isMusicLineActive = true;
}

function stopMusicLine() {
    isMusicLineActive = false;
    try { if (musicAudio) { musicAudio.pause(); musicAudio.currentTime = 0; } } catch (e) {}
}

/**
 * Helper to calculate the current horizontal limit of the level.
 */
function getLevelWidth() {
    let maxX = 5000; // minimum default width
    const findMax = (arr) => {
        for (const o of arr) {
            if (o && typeof o.x === 'number') {
                const r = o.x + (o.w || TILE_SIZE);
                if (r > maxX) maxX = r;
            }
        }
    };
    findMax(customLevel);
    findMax(currentLevel);
    return maxX + 2000; // add some buffer for the end
}

/**
 * Advanced Music Sync: Uses the Audio currentTime to drive the preview line position 
 * based on the game's actual movement speed (pixels per second).
 */
/**
 * Helper to compute the total audio time elapsed to reach a certain world X coordinate,
 * accounting for every speed portal encountered along the way.
 */
function getMusicTimeAtX(targetX) {
    let x = 0;
    let t = 0;
    let mult = 1.0;
    const portals = [...currentLevel, ...customLevel]
        .filter(o => o && o.type >= 20 && o.type <= 24)
        .map(o => ({ x: o.x + o.w / 2, type: o.type }))
        .sort((a, b) => a.x - b.x);

    for (const p of portals) {
        if (p.x >= targetX) break;
        const dx = p.x - x;
        t += dx / (BASE_SPEED * 60 * mult);
        x = p.x;
        if (p.type === 20) mult = 0.8;
        else if (p.type === 21) mult = 1.0;
        else if (p.type === 22) mult = 1.3;
        else if (p.type === 23) mult = 1.6;
        else if (p.type === 24) mult = 2.0;
    }
    t += (targetX - x) / (BASE_SPEED * 60 * mult);
    return t;
}

 // Cooldowns for Undo/Redo UI to prevent rapid re-triggering (ms since epoch)
 let undoCooldownUntil = 0;
 let redoCooldownUntil = 0;

 // Pause/resume helpers: pause the audio without resetting time so it can resume where left off
 function pauseEditorMusic() {
     try { if (musicAudio && !musicAudio.paused) musicAudio.pause(); } catch(e){}
 }
function resumeEditorMusic() {
    try { 
        if (!musicAudio) loadSelectedMusic();
        if (musicAudio && gameState === 'playing') musicAudio.play().catch(()=>{}); 
    } catch(e){}
}

 // --- CLICK BETWEEN FRAMES (settings) ---
 let clickBetweenFrames = false;
 // VSync toggle: when true, we disable the targetFPS limiter (set targetFPS = 0) so the game uses requestAnimationFrame vsync.
 let useVsync = false;
// single shared AudioContext and gain to produce tiny per-frame clicks without creating many contexts
const _clickAudio = (function(){
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const gain = ctx.createGain();
        gain.gain.value = 0.06; // low volume
        gain.connect(ctx.destination);
        return { ctx, gain };
    } catch (e) {
        return null;
    }
})();

function playClick() {
    if (!clickBetweenFrames || !_clickAudio) return;
    try {
        // ensure context resumed on user gesture (some platforms require resume)
        if (_clickAudio.ctx.state === 'suspended') _clickAudio.ctx.resume().catch(()=>{});
        const o = _clickAudio.ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = 1200;
        o.connect(_clickAudio.gain);
        const now = _clickAudio.ctx.currentTime;
        o.start(now);
        o.stop(now + 0.01); // very short click
    } catch (e) {
        // silent failure if audio unavailable
    }
}

let editorMessage = ""; 
let editorMessageTimer = 0;

// Mobile touch cooldown: when a touch-based "action end" occurs we block further touch button presses
// for 500ms so the user must wait half a second before pressing another button (mobile only).
const MOBILE_TOUCH_COOLDOWN_MS = 500;
let mobileTouchCooldownUntil = 0;
const IS_TOUCH_DEVICE = ('ontouchstart' in window) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
let currentPlacementRotation = 0;
// Track active touch identifiers so synthetic/release events (ringer press/release) without a matching touchstart are ignored.
let activeTouchIds = new Set();
let lastTouchTime = 0; // timestamp of the last touchstart to suppress mouse events synthesized by touch
let mouseX = 0; 
let mouseY = 0; 
let editorTrail = []; 

// --- MENU AMBIENT ICONS ---
let menuAmbientIcons = [];
let nextMenuIconSpawn = 0;

// --- TRANSITION STATE ---
let transitionData = {
    active: false,
    alpha: 0,
    mode: 'none', // 'out', 'in'
    targetState: null,
    onMidTransition: null
};

function startTransition(nextState, callback) {
    if (!MODS.transitions) {
        gameState = nextState;
        if (callback) callback();
        return;
    }
    transitionData.active = true;
    transitionData.alpha = 0;
    transitionData.mode = 'out';
    transitionData.targetState = nextState;
    transitionData.onMidTransition = callback;
}
let showEditorTrail = true; 
let isDraggingSlider = false;
let activeSlider = null; 

// New Swipe Variables
let isSwipeMode = false;
let isSwipePlacing = false;
let lastSwipeGrid = {x: null, y: null};

   // Editor Tabs
let currentEditorTab = 'BLOCKS';
const EDITOR_TABS = [
    { id: 'BLOCKS', label: 'BLOCKS' },
    { id: 'SPIKES', label: 'SPIKES' },
    { id: 'TRIGGERS', label: 'TRIGGERS' },
    { id: 'PORTALS', label: 'PORTALS' },
    { id: 'DECOR', label: 'DECOR' },   // Decoration tab (non-interactive visuals)
    { id: 'TOOLS', label: 'TOOLS' }
];

// Toolbar pagination so a tab can contain many tools without overflowing the screen
let editorToolbarPage = 0;
const TOOLS_PER_PAGE = 8;

/**
 * Editor toolbar geometry helper — returns consistent coordinates used by both renderer and input hit-tests.
 * Ensures the visual tool cells and their clickable areas are computed identically.
 * Params:
 *  - vWidth, vHeight: viewport size in virtual units (canvas.width / renderScale, canvas.height / renderScale)
 *  - filteredTools: array of tools on the current page (pageTools)
 *  - pageIndex: current toolbar page
 *  - toolW, toolH: cell size
 *  - navSize: size of nav buttons
 *
 * Returns: { toolsStartX, toolsStartY, toolsTotalW, navLeftX, navRightX, navY, toolbarBgTop }
 */
function getEditorToolbarGeometry(vWidth, vHeight, filteredTools, pageIndex, toolW = 50, toolH = 50, navSize = 36) {
    const pageStart = pageIndex * TOOLS_PER_PAGE;
    const pageTools = filteredTools.slice(pageStart, pageStart + TOOLS_PER_PAGE);
    const toolsTotalW = pageTools.length * (toolW + 10);
    // match drawEditor centering logic exactly
    const toolsStartX = Math.max(8, (vWidth - toolsTotalW) / 2);
    const toolsStartY = vHeight - 70;
    const navLeftX = 8;
    const navRightX = Math.max(0, vWidth - navSize - 8);
    const navY = toolsStartY + 7;
    // toolbar background top (renderer uses startY - 10)
    const toolbarBgTop = toolsStartY - 10;
    return { toolsStartX, toolsStartY, toolsTotalW, navLeftX, navRightX, navY, toolbarBgTop, pageTools };
}

// New helper to compute editor tab geometry so draw and input use identical coords
function getEditorTabsGeometry(vWidth, vHeight, tabWidth = 80, tabHeight = 24, spacing = 5) {
    const totalTabsW = EDITOR_TABS.length * (tabWidth + spacing);
    const tabStartX = (vWidth - totalTabsW) / 2;
    // keep toolbar baseline consistent with toolbar math (toolbar startY = vHeight - 70)
    const toolbarStartY = vHeight - 70;
    // bring tabs slightly closer to the toolbox by reducing vertical offset so the tabs sit just above the toolbar
    const tabStartY = toolbarStartY - 34; // adjusted from -40 to -34 for a tighter fit
    return { tabStartX, tabStartY, tabWidth, tabHeight, totalTabsW, spacing };
}

const EDITOR_TOOLS = [
    // BLOCKS
    { id: 1, label: 'BLK', color: COLORS.block, category: 'BLOCKS' },
    { id: 33, label: 'BLK-8', color: COLORS.block, category: 'BLOCKS' },
    { id: 34, label: 'BLK-6', color: COLORS.block, category: 'BLOCKS' },
    { id: 35, label: 'BLK-7', color: COLORS.block, category: 'BLOCKS' },
    { id: 31, label: 'SLP-U', color: COLORS.block, category: 'BLOCKS' }, // Slope Up
    { id: 32, label: 'SLP-D', color: COLORS.block, category: 'BLOCKS' }, // Slope Down
    // New decorative blocks
    { id: 25, label: 'GLS', color: COLORS.glass, category: 'BLOCKS' },   // Glass (semi-transparent)
    { id: 26, label: 'MET', color: COLORS.metal, category: 'BLOCKS' },   // Metal (shiny)
    { id: 27, label: 'BRC', color: COLORS.brick, category: 'BLOCKS' },   // Brick (textured)
    // New slab block (collidable textured slab)

    // Decorative-only, non-collidable block textures (placed from BLOCKS tab)
    { id: 60, label: 'D-05', color: '#ddd', category: 'BLOCKS' },       // uses /square_f_05_001.png (non-collidable decorative)
    { id: 61, label: 'D-09', color: '#bbb', category: 'BLOCKS' },       // uses /square_09_001.png (non-collidable decorative)
    { id: 62, label: 'D-67', color: '#ccc', category: 'BLOCKS' },       // uses /Square6767.png (non-collidable decorative)
    { id: 63, label: 'B-02', color: COLORS.block, category: 'BLOCKS' },
    { id: 64, label: 'B-03', color: COLORS.block, category: 'BLOCKS' },
    { id: 65, label: 'B-04', color: COLORS.block, category: 'BLOCKS' },
    { id: 66, label: 'B-F01', color: COLORS.block, category: 'BLOCKS' },
    { id: 67, label: 'B-F02', color: COLORS.block, category: 'BLOCKS' },
    { id: 68, label: 'B-F03', color: COLORS.block, category: 'BLOCKS' },
    { id: 69, label: 'B-F06', color: COLORS.block, category: 'BLOCKS' },
    { id: 70, label: 'B-F07', color: COLORS.block, category: 'BLOCKS' },

    // Slab block moved later so it appears on the 3rd toolbar page (collidable textured slab)
    { id: 73, label: 'SLB', color: COLORS.block, category: 'BLOCKS' },
    // New white collision block (collidable) - uses whiteblock.png texture
    { id: 74, label: 'WBL', color: '#ffffff', category: 'BLOCKS' },

    // SPIKES
    { id: 2, label: 'SPK', color: COLORS.spike, category: 'SPIKES' },
    { id: 7, label: 'S-SPK', color: COLORS.spike, category: 'SPIKES' },
    { id: 28, label: 'LTR', color: COLORS.spike, category: 'SPIKES' },   // Large Tall spike
    { id: 29, label: 'D-SPK', color: COLORS.spike, category: 'SPIKES' },  // Double row spike
    { id: 30, label: 'SAW', color: COLORS.spike, category: 'SPIKES' },   // Rotating saw hazard (uses SAW texture)

    // TRIGGERS (non-portal triggers)
    { id: 3, label: 'Y-ORB', color: COLORS.orb, category: 'TRIGGERS' },
    { id: 15, label: 'P-ORB', color: COLORS.orbPurple, category: 'TRIGGERS' },
    { id: 16, label: 'R-ORB', color: COLORS.orbRed, category: 'TRIGGERS' },
    { id: 17, label: 'G-ORB', color: COLORS.orbGreen, category: 'TRIGGERS' },
    { id: 18, label: 'B-ORB', color: COLORS.orbBlue, category: 'TRIGGERS' },
    { id: 19, label: 'BK-ORB', color: COLORS.orbBlack, category: 'TRIGGERS' },
    { id: 5, label: 'PAD', color: COLORS.pad, category: 'TRIGGERS' },
    { id: 6, label: 'COIN', color: COLORS.coin, category: 'TRIGGERS' },
    { id: 55, label: 'START', color: '#00FFAA', category: 'TRIGGERS' },
    { id: 14, label: 'COL', color: COLORS.colorTrigger, category: 'TRIGGERS' },

    // PORTALS (moved portal-related tools here)
    { id: 4, label: 'GRAV', color: COLORS.portal, category: 'PORTALS' },
    // moved gravity portals to be immediately after id 4
    { id: 36, label: 'FLIP', color: '#A020F0', category: 'PORTALS' },  // forces upside-down
    { id: 37, label: 'UNFL', color: '#00FFFF', category: 'PORTALS' },  // forces normal orientation
    { id: 8, label: 'WAVE', color: COLORS.wavePortal, category: 'PORTALS' },
    { id: 9, label: 'CUBE', color: COLORS.cubePortal, category: 'PORTALS' },
    { id: 11, label: 'SHIP', color: COLORS.shipPortal, category: 'PORTALS' },
    { id: 12, label: 'BALL', color: COLORS.ballPortal, category: 'PORTALS' },
    { id: 38, label: 'SWNG', color: COLORS.swingPortal, category: 'PORTALS' },
    { id: 10, label: 'UFO', color: COLORS.ufoPortal, category: 'PORTALS' },
    { id: 20, label: 'SLOW', color: COLORS.speedSlow, category: 'PORTALS' },
    { id: 21, label: 'NORM', color: COLORS.speedNormal, category: 'PORTALS' },
    { id: 22, label: 'FAST', color: COLORS.speedFast, category: 'PORTALS' },
    { id: 23, label: 'FAST+', color: COLORS.speedFaster, category: 'PORTALS' },
    { id: 24, label: 'MAX', color: COLORS.speedFastest, category: 'PORTALS' },

    // DECORATIONS: keep visual decoration tools available; chain is a two-tile-tall deco using deco (50).png
    { id: 40, label: 'D40', color: '#666', category: 'REMOVED_DECOR' },
    { id: 41, label: 'D41', color: '#666', category: 'REMOVED_DECOR' },
    { id: 42, label: 'D42', color: '#666', category: 'REMOVED_DECOR' },
    { id: 43, label: 'D43', color: '#666', category: 'REMOVED_DECOR' },
    { id: 44, label: 'D44', color: '#666', category: 'REMOVED_DECOR' },
    { id: 45, label: 'D45', color: '#666', category: 'REMOVED_DECOR' },
    { id: 46, label: 'D46', color: '#666', category: 'REMOVED_DECOR' },
    { id: 47, label: 'D47', color: '#666', category: 'REMOVED_DECOR' },
    { id: 48, label: 'D48', color: '#666', category: 'REMOVED_DECOR' },
    { id: 49, label: 'D49', color: '#666', category: 'REMOVED_DECOR' },
    { id: 50, label: 'D50', color: '#666', category: 'REMOVED_DECOR' },
    { id: 51, label: 'D51', color: '#666', category: 'REMOVED_DECOR' },
    { id: 52, label: 'D52', color: '#666', category: 'REMOVED_DECOR' },
    { id: 53, label: 'D53', color: '#666', category: 'REMOVED_DECOR' },
    { id: 54, label: 'D54', color: '#666', category: 'REMOVED_DECOR' },

    // Chain decoration (two tiles tall) - direct editor tool to place type 57 decorations
    { id: 57, label: 'CHAIN', color: '#888', category: 'DECOR' },
    // New small pulsing decoration: pulse1 (uses deco (49).png)
    { id: 58, label: 'P1', color: '#eee', category: 'DECOR' },
    // New pulsing decoration "pulse2" mapped to deco (51).png
    { id: 59, label: 'P2', color: '#fff', category: 'DECOR' },

    // TOOLS
    { id: 99, label: 'SEL', color: '#8A2BE2', category: 'TOOLS' },
    { id: 100, label: 'NOT', color: '#666666', category: 'TOOLS' }, // NO-OP / camera-only tool
    // Settings tool: opens a small chooser to pick Platformer vs Classic for the next playtest
    { id: 101, label: 'SET', color: '#FFA500', category: 'TOOLS' },
    // Move trigger tool: place a move trigger that targets a group id and applies X/Y offsets when activated.
    { id: 71, label: 'MTR', color: '#FF69B4', category: 'TOOLS' },
    // Toggle Trigger: place a toggle that, when activated, toggles active state of objects in a group (type 72)
    { id: 72, label: 'TGL', color: '#FF8C00', category: 'TOOLS' },
    { id: 0, label: 'DEL', color: '#ff4444', category: 'TOOLS' }
];

// --- LEVEL STORAGE & PARSING ---
let mainLevel = []; 
let currentLevel = []; 
let isPlayTesting = false; 
let isEditable = true; // flag to prevent editing built-in/online levels
let selectedLevelIndex = 0;

// --- FILE I/O HELPERS ---
function exportLevel() {
    const dataToExport = {
        musicIndex: selectedMusicIndex,
        objects: customLevel
    };
    const dataStr = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([dataStr], {type: "text/plain"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'my_level.txt';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    editorMessage = "Exported!"; 
    editorMessageTimer = 60;
}

function importLevel() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.json';
    input.onchange = e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = readerEvent => {
            try {
                const parsed = JSON.parse(readerEvent.target.result);
                if (parsed && parsed.objects && Array.isArray(parsed.objects)) {
                    pushUndo();
                    customLevel = parsed.objects;
                    selectedMusicIndex = (typeof parsed.musicIndex === 'number') ? parsed.musicIndex : 0;
                    loadSelectedMusic();
                    editorMessage = "Imported Level & Song!";
                    editorMessageTimer = 60;
                    selectedObjects = [];
                } else if (Array.isArray(parsed)) {
                    // Backwards compatibility for old format
                    pushUndo();
                    customLevel = parsed;
                    editorMessage = "Imported (No Song Data)";
                    editorMessageTimer = 60;
                    selectedObjects = [];
                } else alert("Invalid level file format.");
            } catch (err) { alert("Error parsing file."); }
        }
        reader.readAsText(file, 'UTF-8');
    }
    input.click();
}

// --- LEVEL DESIGN ---
const LEVEL_MAP = []; // main built-in level removed
const COLS = 0;
const ROWS = 0;

function parseMainLevel() {
    mainLevel = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const char = LEVEL_MAP[r][c];
            if (char !== ' ') {
                let type = 0;
                if (char === 'G' || char === '1' || char === '#') type = 1; 
                if (char === '2') type = 2; 
                if (char === '3') type = 3; 
                if (char === '4') type = 4; 
                if (type !== 0) {
                    mainLevel.push({x: c*TILE_SIZE, y: r*TILE_SIZE, w: TILE_SIZE, h: TILE_SIZE, type: type, active: true, rotation: 0});
                }
            }
        }
    }
}
function initCustomLevel() {
    customLevel = [];
}

// --- GAME STATE ---
let attempts = 1;
let coinsCollected = 0;
let gameState = 'loading'; 
let loadingProgress = 0;
let particles = [];
// wrap the array push so spawning respects the MODS.particles toggle.
// we keep the original push available on _origPush for potential internal uses.
particles._origPush = particles.push.bind(particles);
particles.push = function () {
    try {
        if (MODS && MODS.particles === false) return null;
    } catch (e) {}
    return particles._origPush(...arguments);
};
let showHitboxes = false;
let deathTimer = 0;
let screenShake = 0;
let menuScrollX = 0; 
let frameCount = 0;
// track last known gameState for music/state transitions
let lastGameState = gameState;
const camera = { x: 0, y: 0 }; 
const player = {
    x: 100, y: 0, w: TILE_SIZE - 4, h: TILE_SIZE - 4,
    vx: BASE_SPEED, vy: 0, angle: 0,
    onGround: false, gravityInverted: false,
    mode: 'cube', trail: [], speedMultiplier: 1.0,
    bufferedJump: false, // allow buffering a jump input for ball mode
    bufferEnabled: false, // new: generic "press-in-air" buffer that enables orb activation while true
    prevOnGround: false,  // track previous physics-step grounded state so input can decide buffering accurately
    // Trail fade controls for per-jump fade in/out
    trailFadeTimer: 0,
    trailFadeDuration: 40, // measured in frames (approx at 60fps)
    trailFadeActive: false,
    trailAlpha: 0
};

// --- INPUT HANDLING ---
let jumpPressed = false;
let jumpHeld = false;
let inputQueue = []; // For Click Between Frames (CBF) precision

function checkCircleClick(mx, my, btn) {
    // Defensive guard: if btn is missing or malformed, treat as no-hit instead of throwing.
    if (!btn || typeof btn !== 'object') return false;
    const rx = typeof btn.r === 'number' ? btn.r : (typeof btn.w === 'number' ? Math.max(btn.w, btn.h) / 2 : 0);
    if (!rx) return false;
    const r = rx * (btn.scale || 1.0);
    const bx = (typeof btn.x === 'number') ? btn.x : 0;
    const by = (typeof btn.y === 'number') ? btn.y : 0;
    const dx = mx - bx; const dy = my - by;
    return (dx*dx + dy*dy) <= (r * r);
}
function checkRectClick(mx, my, x, y, w, h) {
    return mx >= x && mx <= x + w && my >= y && my <= y + h;
}

function rgbToHex(r, g, b) { return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
function hexToRgb(hex) {
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) } : { r: 0, g: 0, b: 0 };
}

function handleInput(e) {
    // Guard: ignore invalid or malformed events (prevents errors when e or e.type is undefined)
    if (!e || typeof e.type !== 'string') return;
    // Suppress mouse events that are synthesized by touch on many mobile browsers:
    // if a touch happened recently, drop immediate mouse events to avoid double inputs.
    if ((e.type === 'mousedown' || e.type === 'mousemove' || e.type === 'mouseup') && (Date.now() - lastTouchTime) < 700) {
        return;
    }
    const rect = canvas.getBoundingClientRect();
    // Robust pointer extraction: support touch events, mouse events, wheel events, and gracefully
    // handle keyboard events (no pointer coords) by falling back to 0 so subsequent tests won't throw.
    let clientX = 0, clientY = 0;


    if (e && typeof e.type === 'string' && e.type.startsWith('touch') && e.changedTouches && e.changedTouches.length > 0) {
        clientX = e.changedTouches[0].clientX;
        clientY = e.changedTouches[0].clientY;
    } else if (typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        clientX = e.clientX;
        clientY = e.clientY;
    } else if (e && e.type === 'wheel' && typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        clientX = e.clientX;
        clientY = e.clientY;
    } else {
        // fallback for keyboard or other non-pointer events
        clientX = rect.left;
        clientY = rect.top;
    }
    const mx = (clientX - rect.left) / renderScale;
    const my = (clientY - rect.top) / renderScale;
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const isActionStart = (e.type === 'mousedown' || e.type === 'touchstart');
    const isActionEnd = (e.type === 'mouseup' || e.type === 'touchend');

    // Mobile: ignore spurious touchend events that didn't have a matching touchstart (e.g., ringer/release).
    // Maintain a set of active touch identifiers on touchstart and only process touchend if the id was seen.
    if (e.type && e.type.startsWith('touch')) {
        // handle multiple changed touches but typically it's single-touch UI
        // guard against non-touch events or synthetic events that lack changedTouches
        if (e.changedTouches && e.changedTouches.length) {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (e.type === 'touchstart') {
                    activeTouchIds.add(t.identifier);
                } else if (e.type === 'touchend' || e.type === 'touchcancel') {
                    // If we never saw a touchstart for this identifier, ignore the entire event to avoid fake inputs.
                    if (!activeTouchIds.has(t.identifier)) {
                        // swallow this event (treat as non-action)
                        return;
                    }
                    // finally remove the id from the active set (valid end)
                    activeTouchIds.delete(t.identifier);
                }
            }
        } else {
            // no changedTouches present (defensive): ignore to avoid undefined access
            return;
        }
    }

    // If this is a touch device, enforce a short cooldown after any touch "action end" so buttons can't be spammed.
    // Allow gameplay jump inputs (while playing) to bypass the cooldown so jumping is never blocked.
    if (IS_TOUCH_DEVICE && e.type && e.type.startsWith('touch')) {
        if (Date.now() < mobileTouchCooldownUntil) {
            // Allow touches through for gameplay and the editor (so camera movement & editing remain responsive),
            // but block rapid repeated touches in other UI states (menus/skins/settings/etc.).
            if (gameState !== 'playing' && gameState !== 'editor') {
                return;
            }
        }
    }

    // When a touch 'action end' occurs, start the cooldown window so subsequent touches are blocked for 500ms.
    // This is intentionally placed early so the current touch still processes, but the next touch within 500ms will be dropped.
    if (IS_TOUCH_DEVICE && isActionEnd) {
        mobileTouchCooldownUntil = Date.now() + MOBILE_TOUCH_COOLDOWN_MS;
    }

    if (e.type === 'keydown' && e.code === 'Backquote') {
        if (gameState === 'playing' || gameState === 'dying') { 
            // remember where to return when unpausing (playing, dying, etc.)
            pausedReturnState = gameState;
            gameState = 'paused'; 
            // pause music on pause (don't reset time so it can resume)
            pauseEditorMusic();
            return; 
        } else if (gameState === 'paused') { 
            // restore previous state if available, otherwise default to playing
            gameState = pausedReturnState || 'playing'; 
            // resume music when returning to playing
            if (gameState === 'playing') resumeEditorMusic();
            pausedReturnState = null;
            return; 
        }
    }
    if (e.type === 'keydown' && e.code === 'Tab') {
        e.preventDefault();
        try {
            // Use centralized check to ensure only owner or agreed owner-candidate can toggle mods
            if (canOpenMods()) {
                isModMenuOpen = !isModMenuOpen;
            } else {
                editorMessage = "Mod menu: owner-only";
                editorMessageTimer = 60;
            }
        } catch (e) {
            isModMenuOpen = false;
        }
        return;
    }

    if (gameState === 'editor' && isMusicModalOpen && isActionEnd) {
        // Prevent the modal from being immediately closed by the same touch that opened it.
        // If the modal was just opened, ignore close attempts until the cooldown expires.
        const nowMs = Date.now();
        if (nowMs < musicModalCooldownUntil) {
            // still within cooldown window - ignore this end event so the modal remains open
            return;
        }

        const mw = 440, mh = 300, mx0 = (vWidth - mw) / 2, my0 = (vHeight - mh) / 2;
        // NEW: import button area in modal header (left side)
        const importBtn = { x: mx0 + 12, y: my0 + 12, w: 86, h: 30 }; // matches visual area in drawMusicModal
        if (checkRectClick(mx, my, importBtn.x, importBtn.y, importBtn.w, importBtn.h)) {
            // trigger file picker for custom music import
            try { customMusicInput.click(); } catch (e) { /* ignore */ }
            return;
        }

        // if clicked inside modal area, translate click to list coordinates accounting for scroll
        if (mx >= mx0 && mx <= mx0 + mw && my >= my0 && my <= my0 + mh) {
            // compute visible row spacing and adjust for musicModalScroll
            const rowHeight = 50;
            const listTop = my0 + 70 - musicModalScroll;
            for (let i = 0; i < MUSIC_LIST.length; i++) {
                const rowY = listTop + i * rowHeight;
                // only check clicks for visible rows (small optimization)
                if (rowY + 30 < my0 || rowY - 20 > my0 + mh) continue;
                if (checkRectClick(mx, my, mx0 + 280, rowY - 15, 60, 30)) {
                    selectedMusicIndex = i;
                    loadSelectedMusic();
                    try { if (musicAudio) musicAudio.play().catch(()=>{}); } catch(e){}
                    return;
                }
                if (checkRectClick(mx, my, mx0 + 350, rowY - 15, 60, 30)) {
                    selectedMusicIndex = i;
                    isMusicModalOpen = false;
                    if (!isPlayTesting) stopEditorMusic();
                    editorMessage = "Song Selected!";
                    editorMessageTimer = 60;
                    return;
                }
            }
            if (checkRectClick(mx, my, mx0 + mw - 40, my0 + 10, 30, 30)) {
                isMusicModalOpen = false;
                if (!isPlayTesting) stopEditorMusic();
                return;
            }
            return;
        } else {
            isMusicModalOpen = false;
            if (!isPlayTesting) stopEditorMusic();
            return;
        }
    }
    // Owner Agreement Modal input handling (AGREE / DECLINE)
    if (ownerAgreementModal && isActionEnd) {
        // modal areas stored in ctx._ownerModalAreas when drawn; fallback compute if missing
        const vWidth = canvas.width / renderScale;
        const vHeight = canvas.height / renderScale;
        const w = 520, h = 220, x = (vWidth - w) / 2, y = (vHeight - h) / 2;
        const btnW = 120, btnH = 40;
        const agreeX = vWidth/2 - btnW - 16, declineX = vWidth/2 + 16;
        const btnY = y + h - 62;
        const agreeArea = { x: agreeX, y: btnY, w: btnW, h: btnH };
        const declineArea = { x: declineX, y: btnY, w: btnW, h: btnH };

        if (checkRectClick(mx, my, agreeArea.x, agreeArea.y, agreeArea.w, agreeArea.h)) {
            ownerAgreed = true;
            ownerAgreementModal = false;
            try { localStorage.setItem('gd_owner_agreed_v1', '1'); } catch(e){}
            // grant instant perks: unlock all skins and mark account as owner
            try {
                // ensure unlockedSkins structure exists
                if (!playerStats.unlockedSkins || typeof playerStats.unlockedSkins !== 'object') playerStats.unlockedSkins = {};
                const categories = ['cube','ship','ball','ufo','wave','swing'];
                for (const cat of categories) {
                    playerStats.unlockedSkins[cat] = [];
                    for (let i=0;i<50;i++) playerStats.unlockedSkins[cat].push(i);
                }
                // save locally
                saveStats(); saveAppearance();
            } catch(e){}
            return;
        }
        if (checkRectClick(mx, my, declineArea.x, declineArea.y, declineArea.w, declineArea.h)) {
            ownerAgreed = false;
            ownerAgreementModal = false;
            try { localStorage.setItem('gd_owner_agreed_v1', '0'); } catch(e){}
            return;
        }
    }

    if (isModMenuOpen && isActionEnd) {
        const menuW = 300, menuH = 350;
        const menuX = (vWidth - menuW) / 2, menuY = (vHeight - menuH) / 2;
        if (checkRectClick(mx, my, menuX + 20, menuY + 60, 20, 20)) {
            // toggle noclip; when enabling mark both the noclipPenalty and a persistent run-disqualified flag
            MODS.noclip = !MODS.noclip;
            if (MODS.noclip) {
                // mark both flags so the run remains disqualified even if noclip is later turned off
                noclipPenalty = 1;
                noclipRunDisqualified = 1;
                if (gameState === 'playing') {
                    editorMessage = "Noclip enabled: run disqualified";
                    editorMessageTimer = 90;
                } else {
                    editorMessage = "Noclip enabled: future run disqualified";
                    editorMessageTimer = 60;
                }
            } else {
                // When disabling noclip mid-run we intentionally DO NOT clear noclipPenalty or noclipRunDisqualified.
                // This prevents turning noclip off to bypass disqualification for the current run.
                editorMessage = "Noclip disabled (run still disqualified until you leave/re-enter)";
                editorMessageTimer = 90;
            }
            saveSettings();
        }
        if (checkRectClick(mx, my, menuX + 20, menuY + 100, 20, 20)) { MODS.showHitboxes = !MODS.showHitboxes; showHitboxes = MODS.showHitboxes; saveSettings(); }
        if (checkRectClick(mx, my, menuX + 20, menuY + 140, 20, 20)) { MODS.lowGravity = !MODS.lowGravity; saveSettings(); }
        if (checkRectClick(mx, my, menuX + 20, menuY + 200, 40, 30)) { MODS.speed = 0.5; saveSettings(); }
        if (checkRectClick(mx, my, menuX + 70, menuY + 200, 40, 30)) { MODS.speed = 1.0; saveSettings(); }
        if (checkRectClick(mx, my, menuX + 120, menuY + 200, 40, 30)) { MODS.speed = 1.5; saveSettings(); }
        if (checkRectClick(mx, my, menuX + 170, menuY + 200, 40, 30)) { MODS.speed = 2.0; saveSettings(); }
        if (checkRectClick(mx, my, menuX + menuW - 30, menuY + 10, 20, 20)) { isModMenuOpen = false; saveSettings(); }
        return; 
    }

    // Quick press-down bounce feedback for main menu buttons (visual only on pointer down)
    if (gameState === 'menu' && isActionStart) {
        if (checkCircleClick(mx, my, MENU_BUTTONS.play)) { bounceButton(MENU_BUTTONS.play); }
        if (checkCircleClick(mx, my, MENU_BUTTONS.skins)) { bounceButton(MENU_BUTTONS.skins); }
        if (checkCircleClick(mx, my, MENU_BUTTONS.editor)) { bounceButton(MENU_BUTTONS.editor); }
        if (checkCircleClick(mx, my, MENU_BUTTONS.online)) { bounceButton(MENU_BUTTONS.online); }
        if (checkCircleClick(mx, my, MENU_BUTTONS.leaderboard)) { bounceButton(MENU_BUTTONS.leaderboard); }

        // Owner-only: toggle global drag mode when clicking the drag button; when dragMode active, clicking any button begins dragging it.
        try {
            if (canOpenMods() && checkCircleClick(mx, my, MENU_BUTTONS.drag)) {
                // toggle drag mode on/off
                window._menuDragMode = !window._menuDragMode;
                editorMessage = window._menuDragMode ? "Drag mode: ON (click a button to move it)" : "Drag mode: OFF";
                editorMessageTimer = 90;
                bounceButton(MENU_BUTTONS.drag);

                // If turning drag mode OFF, persist current button positions to room state immediately so all clients receive it.
                if (!window._menuDragMode) {
                    try {
                        const buttonPositions = {};
                        for (const k in MENU_BUTTONS) {
                            if (!Object.prototype.hasOwnProperty.call(MENU_BUTTONS, k)) continue;
                            const b = MENU_BUTTONS[k];
                            if (!b || typeof b.x !== 'number' || typeof b.y !== 'number') continue;
                            buttonPositions[k] = { x: Math.round(b.x), y: Math.round(b.y) };
                        }
                        if (typeof room !== 'undefined' && room && typeof room.updateRoomState === 'function') {
                            room.updateRoomState({ buttonPositions }).catch(()=>{});
                        }
                    } catch (e) {
                        // silent fallback
                    }
                }

                return;
            }
            // If drag mode is active and owner clicks any menu button, start dragging that specific button
            if (window._menuDragMode && canOpenMods()) {
                for (const key in MENU_BUTTONS) {
                    try {
                        const b = MENU_BUTTONS[key];
                        if (!b) continue;
                        // use circle hit for circular buttons, rect for square buttons
                        const hit = b.square ? checkRectClick(mx, my, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2) : checkCircleClick(mx, my, b);
                        if (hit) {
                            menuDragActive = true;
                            menuDraggingButton = key;
                            bounceButton(b);
                            return;
                        }
                    } catch (e) { /* ignore single-button errors */ }
                }
            }
        } catch (e) { /* ignore permission checks failing */ }
    }

    if ((gameState === 'loading' || gameState === 'press_to_start') && isActionEnd) {
        if (loadingProgress >= 1) {
            gameState = 'menu';
        }
        return;
    }

    if (gameState === 'menu' && isActionEnd) {
        // allow clicking top-left stats to open your own profile
        try {
            if (ctx && ctx._topProfileArea && currentUser && checkRectClick(mx, my, ctx._topProfileArea.x, ctx._topProfileArea.y, ctx._topProfileArea.w, ctx._topProfileArea.h)) {
                profileUser = currentUser.username;
                profileDescription = loadProfileDescription(profileUser);
                profilePublishedLevels = (onlineLevels || []).filter(l => l && l.username === profileUser);
                const userStatsRec = (globalStats || []).find(s => s.username === profileUser) || {};
                const stars = Number(userStatsRec.stars || 0);
                const orbs = Number(userStatsRec.orbs || 0);
                const coins = Number(userStatsRec.coins || 0);
                const createdCount = (onlineLevels || []).filter(l => l && l.username === profileUser).length;
                let creatorPoints = 0;
                try { creatorPoints = Number(localStorage.getItem('gd_creator_points_' + profileUser) || createdCount || 0); } catch (e) { creatorPoints = createdCount; }
                const demonsCompleted = (levelRatings || []).filter(r => r && r.difficulty === 'Hard Demon' && r.username === profileUser).length || 0;
                profileStatsCache[profileUser] = { demons: demonsCompleted, stars, orbs, coins, created: createdCount, creatorPoints };
                isProfileModalOpen = true;
                return;
            }
        } catch (e) {
            // ignore profile open errors and continue with normal menu handling
        }
        // New Lists button click: open lists browser
        if (checkCircleClick(mx, my, MENU_BUTTONS.list)) { startTransition('lists'); return; }
        // Daily Levels button (owner can set daily; everyone can open to play)
        if (checkCircleClick(mx, my, MENU_BUTTONS.daily)) { startTransition('daily'); return; }
        // Hall of Fame quick button (round, white outline)
        if (checkCircleClick(mx, my, MENU_BUTTONS.halloffame)) { startTransition('hall_of_fame'); return; }

        if (checkCircleClick(mx, my, MENU_BUTTONS.play)) { startTransition('level_select'); return; }
        // Check Endless Mode small square (click area is rectangular but reuse circle-hit helper by radius)
        if (checkCircleClick(mx, my, MENU_BUTTONS.endless)) {
            // Open the Endless Mode screen so players can start an endless run (no shutdown)
            startTransition('endless_mode');
            return;
        }
        if (checkCircleClick(mx, my, MENU_BUTTONS.skins)) { startTransition('skins'); return; }
        if (checkCircleClick(mx, my, MENU_BUTTONS.editor)) { startTransition('editor', () => { editorCamera.x = 0; }); return; }
        if (checkCircleClick(mx, my, MENU_BUTTONS.online)) { startTransition('online_levels'); return; }
        // Discord button: open external invite link in a new tab/window
        if (checkCircleClick(mx, my, MENU_BUTTONS.gddp)) { startTransition('gddp'); return; }
        // Hall of Fame button: open curated Hall of Fame panel
        // NOTE: the click handler for Hall of Fame was previously duplicated (causing accidental double-loads).
        // We keep a single transition here and handle actual level loading from the hall_of_fame UI instead.
        if (checkCircleClick(mx, my, MENU_BUTTONS.halloffame)) { startTransition('hall_of_fame'); return; }
        if (checkCircleClick(mx, my, MENU_BUTTONS.discord)) {
            (function openDiscordSafely(url) {
                // Try window.open first (fastest). Some platforms or browsers block it; fallback to an <a> click,
                // and finally fall back to navigating the current window.
                try {
                    const newWin = window.open(url, "_blank");
                    if (newWin) return;
                } catch (e) {
                    // continue to anchor fallback
                }
                try {
                    const a = document.createElement('a');
                    a.href = url;
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    // iOS Safari requires the element to be in the DOM for click to be trusted
                    a.style.position = 'absolute';
                    a.style.left = '-9999px';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    return;
                } catch (e) {
                    // final fallback
                    try { window.location.href = url; } catch (_) {}
                }
            })("https://discord.gg/SnnZuGPkY8");
            return;
        }
        if (checkCircleClick(mx, my, MENU_BUTTONS.leaderboard)) { startTransition('leaderboard'); return; }
        if (checkCircleClick(mx, my, MENU_BUTTONS.settings)) { startTransition('settings'); return; }
    }

    if (gameState === 'leaderboard' && isActionEnd) {
        if (checkRectClick(mx, my, 20, 20, 80, 40)) { startTransition('menu'); return; }
        const cx = vWidth / 2;
        // Use the same tabs layout as drawLeaderboard so hit areas remain consistent if tabs change
        const tabs = [
            { id: 'STARS', x: cx - 205, y: 80, w: 100, h: 36 },
            { id: 'ORBS',  x: cx - 100, y: 80, w: 100, h: 36 },
            { id: 'PLAY',  x: cx + 5,   y: 80, w: 100, h: 36 },
            { id: 'CREATORS', x: cx + 110, y: 80, w: 100, h: 36 },
            { id: 'DEMONS', x: cx + 215, y: 80, w: 120, h: 36 } // new tab area
        ];
        for (const t of tabs) {
            if (checkRectClick(mx, my, t.x, t.y, t.w, t.h)) {
                leaderboardTab = t.id;
                return;
            }
        }
    }

    // GDDP screen back handling (ensure Back button works on the GDDP screen) + Create Pack (owner-only)
    if (gameState === 'gddp' && isActionEnd) {
        if (checkRectClick(mx, my, 20, 20, 80, 40)) { startTransition('menu'); return; }

        // Create Pack button area (drawn in drawGDDP at bottom-right of the panel)
        // Hit area: right side near panel; matches drawGDDP placement: use approximate region so clicks register.
        const vWidth = canvas.width / renderScale;
        const vHeight = canvas.height / renderScale;
        const w = Math.min(760, vWidth - 80);
        const h = Math.min(520, vHeight - 120);
        const x = (vWidth - w) / 2;
        const y = (vHeight - h) / 2;
        const createBtn = { x: x + w - 160, y: y + h - 72, w: 140, h: 40 };

        if (checkRectClick(mx, my, createBtn.x, createBtn.y, createBtn.w, createBtn.h)) {
            // Only owners may create new rank packs
            if (!currentUser || !canOpenMods()) {
                editorMessage = "Only owner can create packs";
                editorMessageTimer = 90;
                return;
            }
            const name = prompt("Pack name:", "New Rank Pack");
            if (!name) { editorMessage = "Create cancelled"; editorMessageTimer = 40; return; }
            const requiredStr = prompt("Demons required to rank up to next pack (integer):", "0");
            const required = Math.max(0, parseInt(requiredStr || "0", 10) || 0);
            // Create the pack record in gd_rank_packs (owner-managed)
            (async () => {
                try {
                    await room.collection('gd_rank_packs').create({
                        name: name.substring(0, 64),
                        owner_username: currentUser.username,
                        level_ids: [],
                        required_demons_to_unlock_next: required,
                        rank_index: gdRankPacks.length
                    });
                    editorMessage = "Pack created";
                    editorMessageTimer = 90;
                } catch (e) {
                    console.warn("Create pack failed", e);
                    editorMessage = "Create failed";
                    editorMessageTimer = 90;
                }
            })();
            return;
        }

        // Detect clicks on individual packs listed in the panel so owners can add/remove level IDs
        // DrawGDDP renders packs starting at listY = y + 84 with rowH = 56 and gap = 8
        try {
            const listStartY = y + 84;
            const rowH = 56;
            const gap = 8;
            // account for vertical scroll when detecting clicks
            for (let i = 0; i < (gdRankPacks || []).length; i++) {
                const ry = listStartY + i * (rowH + gap) - gdPacksScroll;
                const rx = x + 24;
                const rw = w - 48;
                if (checkRectClick(mx, my, rx, ry, rw, rowH)) {
                    const pack = gdRankPacks[i];
                    if (!pack) { editorMessage = "Invalid pack"; editorMessageTimer = 60; return; }
                    // If owner, allow editing level_ids
                    // Allow editing if the current user is the pack owner OR has owner/mod privileges.
                    if (!currentUser || !(canOpenMods() || (pack.owner_username && currentUser && pack.owner_username === currentUser.username))) {
                        // non-owner simply view list of levels
                        const ids = (pack.level_ids || []).slice();
                        if (ids.length === 0) { editorMessage = "No levels in this pack"; editorMessageTimer = 60; return; }
                        let msg = "Levels in pack:\n";
                        ids.forEach((id, idx) => msg += `${idx+1}. ${id}\n`);
                        alert(msg);
                        return;
                    }
                    // Owner edit flow
                    const action = prompt("Type 'add' to add level ID, 'remove' to remove level ID, 'view' to list current IDs:", "add");
                    if (!action) return;
                    const act = action.trim().toLowerCase();
                    if (act === 'view') {
                        const ids = (pack.level_ids || []).slice();
                        let msg = "Levels in pack:\n";
                        if (ids.length === 0) msg += "(none)";
                        else ids.forEach((id, idx) => msg += `${idx+1}. ${id}\n`);
                        alert(msg);
                        return;
                    } else if (act === 'add') {
                        const lid = prompt("Enter level ID to add to pack:");
                        if (!lid) return;
                        (async () => {
                            try {
                                const arr = Array.isArray(pack.level_ids) ? pack.level_ids.slice() : [];
                                if (!arr.includes(lid)) arr.push(lid);
                                await room.collection('gd_rank_packs').update(pack.id, { level_ids: arr });
                                editorMessage = "Level added to pack";
                                editorMessageTimer = 90;
                            } catch (e) {
                                console.warn("Add level to pack failed", e);
                                editorMessage = "Add failed";
                                editorMessageTimer = 90;
                            }
                        })();
                        return;
                    } else if (act === 'remove') {
                        const lid = prompt("Enter level ID to remove from pack:");
                        if (!lid) return;
                        (async () => {
                            try {
                                const arr = (pack.level_ids || []).filter(id => id !== lid);
                                await room.collection('gd_rank_packs').update(pack.id, { level_ids: arr });
                                editorMessage = "Level removed from pack";
                                editorMessageTimer = 90;
                            } catch (e) {
                                console.warn("Remove level from pack failed", e);
                                editorMessage = "Remove failed";
                                editorMessageTimer = 90;
                            }
                        })();
                        return;
                    } else {
                        editorMessage = "Unknown action";
                        editorMessageTimer = 60;
                        return;
                    }
                }
            }
        } catch (e) {
            // ignore pack click handling errors to avoid breaking gddp UI
            console.warn("GDDP pack click handler error", e);
        }
    }

    if (gameState === 'online_levels') {
        const cx = vWidth / 2;
        const listW = 600;
        const listH = Math.max(200, vHeight - 190);
        const listX = cx - listW / 2;
        const baseListY = 120;

        if (e.type === 'wheel') {
            e.preventDefault();
            onlineLevelsScroll += e.deltaY;
            const itemH = 64;
            const contentH = Math.max(0, sortedOnlineLevels().length * itemH);
            const maxScroll = Math.max(0, contentH - listH);
            onlineLevelsScroll = Math.max(0, Math.min(maxScroll, onlineLevelsScroll));
            return;
        }

        if (e.type === 'touchstart') {
            const clientY = e.changedTouches[0].clientY;
            const clientX = e.changedTouches[0].clientX;
            const tx = (clientX - rect.left) / renderScale;
            const ty = (clientY - rect.top) / renderScale;
            if (tx >= listX && tx <= listX + listW && ty >= baseListY && ty <= baseListY + listH) {
                onlineTouchStartY = clientY;
                onlineScrollStart = onlineLevelsScroll;
                return;
            }
        }

        if (e.type === 'touchmove' && onlineTouchStartY !== null) {
            e.preventDefault();
            const clientY = e.changedTouches[0].clientY;
            const delta = (onlineTouchStartY - clientY) / renderScale;
            onlineLevelsScroll = onlineScrollStart + delta;
            const itemH = 64;
            const contentH = Math.max(0, sortedOnlineLevels().length * itemH);
            const maxScroll = Math.max(0, contentH - listH);
            onlineLevelsScroll = Math.max(0, Math.min(maxScroll, onlineLevelsScroll));
            return;
        }

        if (e.type === 'touchend' || e.type === 'touchcancel') {
            onlineTouchStartY = null;
        }

        if (isActionEnd) {
            if (checkRectClick(mx, my, ONLINE_LEVELS_BUTTONS.back.x, ONLINE_LEVELS_BUTTONS.back.y, ONLINE_LEVELS_BUTTONS.back.w, ONLINE_LEVELS_BUTTONS.back.h)) { startTransition('menu'); return; }
            
            const headerW = 600;
            const headerX = cx - headerW / 2;
            const headerY = 75;

            // Search hit
            const searchW = 320, searchH = 32;
            const searchX = headerX;
            const searchY = headerY;
            
            // clear 'X'
            const clX = searchX + searchW - 35, clY = searchY + 5, clW = 25, clH = 22;
            if (checkRectClick(mx, my, clX, clY, clW, clH) && onlineSearchQuery) {
                onlineSearchQuery = ""; onlinePage = 0; onlineLevelsScroll = 0; return;
            }
            if (checkRectClick(mx, my, searchX, searchY, searchW, searchH)) {
                const q = prompt("Search online levels (use user:username to open profile):", onlineSearchQuery || "");
                if (q === null) return;
                const trimmed = q.trim();
                // If user prefixed search (user:NAME), open profile modal for that username
                if (/^user:/i.test(trimmed)) {
                    const username = trimmed.replace(/^user:/i, '').trim();
                    if (!username) { editorMessage = "Invalid username"; editorMessageTimer = 60; return; }
                    try {
                        profileUser = username;
                        profileDescription = loadProfileDescription(profileUser);
                        profilePublishedLevels = (onlineLevels || []).filter(l => l && l.username === profileUser);
                        const userStatsRec = (globalStats || []).find(s => s.username === profileUser) || {};
                        const stars = Number(userStatsRec.stars || 0);
                        const orbs = Number(userStatsRec.orbs || 0);
                        const coins = Number(userStatsRec.coins || 0);
                        const createdCount = (onlineLevels || []).filter(l => l && l.username === profileUser).length;
                        let creatorPoints = 0;
                        try { creatorPoints = Number(localStorage.getItem('gd_creator_points_' + profileUser) || createdCount || 0); } catch (e) { creatorPoints = createdCount; }
                        const demonsCompleted = (levelRatings || []).filter(r => r && r.difficulty === 'Hard Demon' && r.username === profileUser).length || 0;
                        profileStatsCache[profileUser] = { demons: demonsCompleted, stars, orbs, coins, created: createdCount, creatorPoints };
                        isProfileModalOpen = true;
                        // reset search UI state
                        onlineSearchQuery = "";
                        onlinePage = 0;
                        onlineLevelsScroll = 0;
                    } catch (e) {
                        editorMessage = "Profile lookup failed";
                        editorMessageTimer = 90;
                    }
                    return;
                } else {
                    // normal level search
                    onlineSearchQuery = trimmed;
                    onlinePage = 0;
                    onlineLevelsScroll = 0;
                    return;
                }
            }

            // Rated Toggle
            const toggleW = 160, toggleH = 32;
            const toggleX = searchX + searchW + 12;
            const toggleY = headerY;
            if (checkRectClick(mx, my, toggleX, toggleY, toggleW, toggleH)) {
                onlineShowRatedOnly = !onlineShowRatedOnly; onlinePage = 0; onlineLevelsScroll = 0; return;
            }

            // Cards click detection
            const itemH = 64;
            const listY = baseListY - onlineLevelsScroll;
            const filtered = sortedOnlineLevels();
            const startIdx = onlinePage * ONLINE_PAGE_SIZE;
            const pageLevels = filtered.slice(startIdx, startIdx + ONLINE_PAGE_SIZE);

            for (let i = 0; i < pageLevels.length; i++) {
                const itemY = listY + i * itemH;
                const cardH = itemH - 8;
                if (itemY + cardH < baseListY || itemY > baseListY + listH) continue;
                // View button area
                const btnW = 80, btnH = 34;
                const btnX = listX + listW - 90, btnY = itemY + (cardH - btnH)/2;
                if (checkRectClick(mx, my, btnX, btnY, btnW, btnH)) {
                    selectedOnlineLevel = pageLevels[i];
                    selectedLevelIndex = -2;
                    gameState = 'level_details';
                    return;
                }
            }

            // Pagination at bottom
            const pagY = baseListY + listH + 20;
            if (onlinePage > 0 && checkRectClick(mx, my, cx - 100, pagY, 60, 34)) { onlinePage--; onlineLevelsScroll = 0; return; }
            if (startIdx + ONLINE_PAGE_SIZE < filtered.length && checkRectClick(mx, my, cx + 40, pagY, 60, 34)) { onlinePage++; onlineLevelsScroll = 0; return; }
        }
    }

    // Hall of Fame input handling: browse curated entries and play them
    if (gameState === 'hall_of_fame') {
        if (e.type === 'wheel') {
            e.preventDefault();
            // reuse online list scroll ergonomics for wheel
            onlineLevelsScroll += e.deltaY;
            const itemH = 64;
            const contentH = Math.max(0, (hallOfFameRecords || []).length * itemH);
            const visibleH = Math.max(200, (canvas.height / renderScale) - 190);
            const maxScroll = Math.max(0, contentH - visibleH);
            onlineLevelsScroll = Math.max(0, Math.min(maxScroll, onlineLevelsScroll));
            return;
        }

        if (isActionEnd) {
            // back button (reuse same visual back button area as other panels)
            if (checkRectClick(mx, my, ONLINE_LEVELS_BUTTONS.back.x, ONLINE_LEVELS_BUTTONS.back.y, ONLINE_LEVELS_BUTTONS.back.w, ONLINE_LEVELS_BUTTONS.back.h)) { startTransition('menu'); return; }
            
            // list items: similar layout to online_levels (centered list)
            const cx = (canvas.width / renderScale) / 2;
            const listW = 600;
            const listH = Math.max(200, (canvas.height / renderScale) - 190);
            const listX = cx - listW / 2;
            const baseListY = 120;

            const itemH = 64;
            const listY = baseListY - onlineLevelsScroll;
            const pageItems = hallOfFameRecords.slice();

            // First attempt: legacy position-based buttons (keeps existing behavior)
            for (let i = 0; i < pageItems.length; i++) {
                const itemY = listY + i * itemH;
                if (itemY + itemH < baseListY || itemY > baseListY + listH) continue;
                const btnW = 80, btnH = 34;
                const btnX = listX + listW - 90, btnY = itemY + (itemH - btnH)/2;
                if (checkRectClick(mx, my, btnX, btnY, btnW, btnH)) {
                    const rec = pageItems[i];
                    if (!rec || !rec.level_id) { editorMessage = "Invalid Hall entry"; editorMessageTimer = 60; return; }
                    // find the online level record locally; if missing, try fetching from collection cache
                    let lvl = (onlineLevels || []).find(l => l && l.id === rec.level_id) || null;
                    if (!lvl) {
                        try {
                            const recs = room.collection('gd_levels_v2').getList() || [];
                            lvl = recs.find(r => r && r.id === rec.level_id) || null;
                        } catch (err) { lvl = null; }
                    }
                    if (!lvl) { editorMessage = "Level not available"; editorMessageTimer = 90; return; }
                    // Open details for the selected hall level (safe load performed by level_details play flow)
                    selectedOnlineLevel = lvl;
                    selectedLevelIndex = -2;
                    gameState = 'level_details';
                    return;
                }
            }

            // Secondary attempt: use renderer-provided hit areas if available (more accurate and robust)
            try {
                if (ctx && Array.isArray(ctx._hallAreas) && ctx._hallAreas.length > 0) {
                    for (let i = 0; i < ctx._hallAreas.length; i++) {
                        const area = ctx._hallAreas[i];
                        if (!area || !area.play) continue;
                        const a = area.play;
                        if (checkRectClick(mx, my, a.x, a.y, a.w, a.h)) {
                            const rec = a.rec || hallOfFameRecords[i];
                            if (!rec || !rec.level_id) { editorMessage = "Invalid Hall entry"; editorMessageTimer = 60; return; }
                            // resolve level record
                            let lvl = (onlineLevels || []).find(l => l && l.id === rec.level_id) || null;
                            if (!lvl) {
                                try {
                                    const recs = room.collection('gd_levels_v2').getList() || [];
                                    lvl = recs.find(r => r && r.id === rec.level_id) || null;
                                } catch (err) { lvl = null; }
                            }
                            if (!lvl) { editorMessage = "Level not available"; editorMessageTimer = 90; return; }
                            selectedOnlineLevel = lvl;
                            selectedLevelIndex = -2;
                            gameState = 'level_details';
                            return;
                        }
                    }
                }
            } catch (e) {
                // ignore fallback errors and continue
            }

            // Owner "Add Level" button handling: placed at top-right of the Hall UI; only owners may use it
            // compute add button area (matches drawHallOfFame placement)
            try {
                const addW = 160, addH = 40;
                const addX = cx + (listW / 2) - addW - 16;
                const addY = baseListY - 56;
                if (checkRectClick(mx, my, addX, addY, addW, addH)) {
                    if (!currentUser || !canOpenMods()) {
                        editorMessage = "Only owner can add Hall entries";
                        editorMessageTimer = 90;
                        return;
                    }
                    const id = prompt("Enter online level ID to add to Hall of Fame:");
                    if (!id) { editorMessage = "Add cancelled"; editorMessageTimer = 40; return; }
                    // optional display name
                    const name = prompt("Optional display name for Hall entry:", "");
                    (async () => {
                        try {
                            // validate existence of level first for better UX
                            let lvl = (onlineLevels || []).find(l => l && l.id === id);
                            if (!lvl) {
                                try {
                                    const recs = room.collection('gd_levels_v2').getList() || [];
                                    lvl = recs.find(r => r && r.id === id) || null;
                                } catch (err) { lvl = null; }
                            }
                            if (!lvl) {
                                editorMessage = "Level ID not found in online levels.";
                                editorMessageTimer = 90;
                                return;
                            }
                            await room.collection('gd_hall_of_fame').create({
                                level_id: id,
                                name: (name || lvl.name || null),
                                owner_username: currentUser.username || GAME_CREATOR,
                                created_at: new Date().toISOString()
                            });
                            editorMessage = "Hall entry added";
                            editorMessageTimer = 90;
                        } catch (e) {
                            console.warn("Failed to add Hall entry", e);
                            editorMessage = "Failed to add Hall entry";
                            editorMessageTimer = 90;
                        }
                    })();
                    return;
                }
            } catch (e) {
                // ignore add-button errors and continue
            }

            // pagination/back handled above; no further actions
        }
    }

    if (gameState === 'level_details' && isActionEnd) {
        // Back button - use central LEVEL_DETAILS_BUTTONS so drawing and hit area match
        const backBtn = LEVEL_DETAILS_BUTTONS.back;
        if (checkRectClick(mx, my, backBtn.x, backBtn.y, backBtn.w, backBtn.h)) {
            startTransition((selectedLevelIndex === -2) ? 'online_levels' : 'level_select');
            return;
        }

        // Creator profile click: open profile modal when clicking the creator name
        const profileBtn = LEVEL_DETAILS_BUTTONS.profile;
        let clickedProfile = false;

        // Primary: use the stored button area if available
        if (profileBtn && checkRectClick(mx, my, profileBtn.x, profileBtn.y, profileBtn.w, profileBtn.h)) {
            profileUser = profileBtn.username || (selectedOnlineLevel ? selectedOnlineLevel.username : null);
            clickedProfile = true;
        }

        // Fallback: if the stored profile area is missing (or didn't match), attempt to re-measure the "BY <username>" text area
        if (!clickedProfile && selectedOnlineLevel) {
            try {
                // Reconstruct where drawLevelDetails draws the creator text
                const vWidth = canvas.width / renderScale;
                const panelW = 640, panelH = 340;
                const panelX = vWidth/2 - panelW/2;
                const panelY = (canvas.height / renderScale - panelH) / 2 + 10;

                // Text properties must match drawLevelDetails: bold 15px Segoe UI, centered at cx, panelY+62
                const cx = vWidth / 2;
                ctx.save();
                ctx.font = "bold 15px Segoe UI";
                const creator = selectedOnlineLevel.username || "Unknown";
                const creatorText = "BY " + creator.toUpperCase();
                const metrics = ctx.measureText(creatorText);
                const textW = metrics.width;
                const textH = 18;
                const pad = 8;
                const textX = cx - textW / 2 - pad;
                const textY = panelY + 62 - textH - pad/2;

                // Expose a deterministic hit area for the "BY <username>" text so clicks open the profile reliably.
                // Store both on the LEVEL_DETAILS_BUTTONS for input handling and on ctx for defensive fallbacks.
                const profileArea = { x: Math.round(cx - textW / 2 - pad), y: Math.round(panelY + 62 - textH - pad/2), w: Math.round(textW + pad*2), h: Math.round(textH + pad) };

                // Draw a "View Profile" button to the right of the creator text
                const btnW = 110;
                const btnH = profileArea.h;
                const btnGap = 12;
                const btnX = Math.round(profileArea.x + profileArea.w + btnGap);
                const btnY = profileArea.y;

                ctx.fillStyle = "#00BFFF";
                roundRect(ctx, btnX, btnY, btnW, btnH, 6, true, true);
                ctx.fillStyle = "#000";
                ctx.font = "bold 13px Segoe UI";
                ctx.textAlign = "center";
                ctx.fillText("View Profile", btnX + btnW / 2, btnY + btnH / 2 + 4);

                // Expose a combined interactive area for the creator name and the button so either click opens the profile
                const combinedX = profileArea.x;
                const combinedY = profileArea.y;
                const combinedW = (btnX + btnW) - profileArea.x;
                const combinedH = Math.max(profileArea.h, btnH);

                LEVEL_DETAILS_BUTTONS.profile = { x: combinedX, y: combinedY, w: combinedW, h: combinedH, username: creator };
                // also keep a copy on ctx for any legacy code paths that reference a stored area
                ctx._levelCreatorArea = { x: combinedX, y: combinedY, w: combinedW, h: combinedH, username: creator, text: creatorText };

                ctx.restore();

                // If the click is inside this recalculated area, treat it as a profile click
                if (checkRectClick(mx, my, textX, textY, textW + pad*2, textH + pad)) {
                    profileUser = creator;
                    clickedProfile = true;
                }
            } catch (e) {
                // ignore measurement failures and continue
            }
        }

        if (clickedProfile) {
            if (!profileUser) { editorMessage = "No creator info"; editorMessageTimer = 60; return; }
            // load description
            profileDescription = loadProfileDescription(profileUser);
            // collect published levels by this user (filter onlineLevels)
            try {
                profilePublishedLevels = (onlineLevels || []).filter(l => l && l.username === profileUser);
            } catch (e) { profilePublishedLevels = []; }
            // compute simple stats from DB caches and local storage: demons completed (count of Hard Demon in diff ratings by this user saved in gd_user_stats?) 
            // For now we approximate from levelRatings (levels they created rated as 'Hard Demon') and globalStats for orbs/stars/coins if available.
            const userStatsRec = (globalStats || []).find(s => s.username === profileUser) || {};
            const stars = Number(userStatsRec.stars || 0);
            const orbs = Number(userStatsRec.orbs || 0);
            const coins = Number(userStatsRec.coins || 0);
            const createdCount = (onlineLevels || []).filter(l => l && l.username === profileUser).length;
            // 'demons completed' interpreted as how many Hard Demon ratings this user has on record (as a simplification)
            const demonsCompleted = (levelRatings || []).filter(r => r && r.difficulty === 'Hard Demon' && r.username === profileUser).length || 0;
            // Creator points: use stored local total from custom key (fallback to createdCount)
            let creatorPoints = 0;
            try { creatorPoints = Number(localStorage.getItem('gd_creator_points_' + profileUser) || createdCount || 0); } catch (e) { creatorPoints = createdCount; }
            profileStatsCache[profileUser] = { demons: demonsCompleted, stars, orbs, coins, created: createdCount, creatorPoints };
            isProfileModalOpen = true;
            return;
        }

        // Online specific buttons: Leaderboard and Comments (use shared coords assigned by drawLevelDetails)
        if (selectedLevelIndex === -2 && selectedOnlineLevel) {
            const lb = LEVEL_DETAILS_BUTTONS.leaderboard;
            const cm = LEVEL_DETAILS_BUTTONS.comments;
            if (checkRectClick(mx, my, lb.x, lb.y, lb.w, lb.h)) {
                gameState = 'level_leaderboard';
                return;
            }
            if (checkRectClick(mx, my, cm.x, cm.y, cm.w, cm.h)) {
                gameState = 'level_comments';
                return;
            }
        }

        // Profile modal input handling (if open)
        if (isProfileModalOpen) {
            // Use ctx-stored areas populated during rendering
            const areas = ctx._profileLevelAreas || [];
            for (let i=0;i<areas.length;i++) {
                const a = areas[i];
                if (a && checkRectClick(mx, my, a.x, a.y, a.w, a.h)) {
                    // Play the clicked published level
                    try {
                        const lvl = a.level;
                        if (!lvl) return;
                        startTransition('playing', () => {
                            currentLevel = typeof lvl.data === 'string' ? JSON.parse(lvl.data) : (lvl.data || []);
                            selectedMusicIndex = (typeof lvl.musicIndex === 'number') ? lvl.musicIndex : 0;
                            loadSelectedMusic();
                            isPlayTesting = false;
                            isEditable = false;
                            resetGame();
                        });
                    } catch (e) {}
                    isProfileModalOpen = false;
                    return;
                }
            }
            // edit description if owner
            if (ctx._profileEditArea && checkRectClick(mx, my, ctx._profileEditArea.x, ctx._profileEditArea.y, ctx._profileEditArea.w, ctx._profileEditArea.h)) {
                const newText = prompt("Enter profile description (max 120 chars):", profileDescription || "");
                if (newText !== null) {
                    profileDescription = (newText || "").substring(0, 120);
                    saveProfileDescription(profileUser, profileDescription);
                }
                return;
            }
            // Promote button (visible to owners/moderators) - stored area from drawProfileModal
            if (ctx._profilePromoteArea && checkRectClick(mx, my, ctx._profilePromoteArea.x, ctx._profilePromoteArea.y, ctx._profilePromoteArea.w, ctx._profilePromoteArea.h)) {
                if (!currentUser) { editorMessage = "Login to promote users"; editorMessageTimer = 90; return; }
                // Only allow actual game creator or ownerCandidate (agreed) or existing moderators to promote
                const requester = currentUser.username;
                // restrict promotions to only the game creator or the agreed OWNER_CANDIDATE (owner-only)
                const allowed = (requester === GAME_CREATOR) || (requester === OWNER_CANDIDATE && ownerAgreed);
                if (!allowed) { editorMessage = "Insufficient permissions to promote."; editorMessageTimer = 90; return; }
                if (!confirm("Promote " + profileUser + " to moderator?")) return;
                (async () => {
                    try {
                        await promoteUserToModerator(profileUser);
                        editorMessage = profileUser + " promoted";
                        editorMessageTimer = 90;
                    } catch (e) {
                        console.warn("Promote failed", e);
                        editorMessage = "Promote failed";
                        editorMessageTimer = 90;
                    }
                })();
                return;
            }
            // click description area (also allow adding if owner)
            if (ctx._profileDescArea && checkRectClick(mx, my, ctx._profileDescArea.x, ctx._profileDescArea.y, ctx._profileDescArea.w, ctx._profileDescArea.h)) {
                if (currentUser && currentUser.username === profileUser) {
                    const newText = prompt("Enter profile description (max 120 chars):", profileDescription || "");
                    if (newText !== null) {
                        profileDescription = (newText || "").substring(0, 120);
                        saveProfileDescription(profileUser, profileDescription);
                    }
                }
                return;
            }
            // close button
            if (ctx._profileClose && checkRectClick(mx, my, ctx._profileClose.x, ctx._profileClose.y, ctx._profileClose.w, ctx._profileClose.h)) {
                isProfileModalOpen = false;
                return;
            }
        }

        // Rate button (now available to authorized users for online levels and main built-in levels)
        {
            const rBtn = LEVEL_DETAILS_BUTTONS.rate;
            // Only proceed if a rate button was drawn (drawLevelDetails controls visibility), otherwise no-op.
            if (rBtn && checkRectClick(mx, my, rBtn.x, rBtn.y, rBtn.w, rBtn.h)) {
                if (!currentUser) {
                    editorMessage = "Login to rate levels.";
                    editorMessageTimer = 90;
                    return;
                }
                try {
                    // Determine the rating target id: use online level id if viewing an online level,
                    // otherwise use a stable synthetic id for main built-in levels: "main_<index>"
                    let targetLevelId = null;
                    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
                        targetLevelId = selectedOnlineLevel.id;
                    } else if (typeof selectedLevelIndex === 'number' && selectedLevelIndex >= 0) {
                        targetLevelId = "main_" + selectedLevelIndex;
                    } else {
                        editorMessage = "No valid level to rate.";
                        editorMessageTimer = 90;
                        return;
                    }

                    // clear any previously selected feature glow so choosing difficulty/stars alone doesn't unintentionally feature the level
                    ratingFeatureSize = 0;
                    const difPrompt = prompt("Enter difficulty (one of: " + DIFFICULTY_LIST.join(", ") + ")", "Hard");
                    if (difPrompt === null) return; // cancelled
                    const dif = DIFFICULTY_LIST.includes(difPrompt) ? difPrompt : "Hard";
                    const starsPrompt = prompt("Enter stars (0-10):", "10");
                    if (starsPrompt === null) return;
                    const starsNum = Math.max(0, Math.min(10, Number(starsPrompt) || 0));

                    // Prompt for feature choice right after stars (none | featured | mythic)
                    const featurePrompt = prompt("Feature type? (enter: none, featured, legendary, or mythic)", "none");
                    const featureChoice = featurePrompt ? featurePrompt.trim().toLowerCase() : "none";
                    // support 'legendary' (pink glow, stronger than featured) and 'mythic' (cyan)
                    let featureTypeValue = null;
                    if (featureChoice === "mythic") featureTypeValue = "mythic";
                    else if (featureChoice === "legendary") featureTypeValue = "legendary";
                    else if (featureChoice === "featured") featureTypeValue = "featured";
                    const featureGlowVal = featureTypeValue === "mythic" ? 5 : (featureTypeValue === "legendary" ? 6 : (featureTypeValue === "featured" ? 1 : 0));

                    // Create/update the rating record (includes feature metadata) — inline to ensure immediate application.
                    (async () => {
                        try {
                            if (!currentUser) {
                                editorMessage = "Login to rate levels.";
                                editorMessageTimer = 90;
                                return;
                            }

                            // find existing rating by this user for this level
                            const existing = levelRatings.find(r => r.level_id === targetLevelId && r.username === currentUser.username);

                            if (Number(starsNum) === 0) {
                                // zero stars -> do not create a stars record; update difficulty and feature metadata instead
                                if (existing) {
                                    await room.collection('gd_ratings').update(existing.id, {
                                        difficulty: dif,
                                        featureGlow: featureGlowVal,
                                        featureType: featureTypeValue
                                    });
                                } else {
                                    // update level record if no rating exists
                                    try {
                                        await room.collection('gd_levels_v2').update(targetLevelId, {
                                            difficulty: dif,
                                            featureGlow: featureGlowVal,
                                            featureType: featureTypeValue
                                        });
                                    } catch (e) {
                                        // fallback: create a minimal rating record to hold feature metadata
                                        await room.collection('gd_ratings').create({
                                            level_id: targetLevelId,
                                            difficulty: dif,
                                            stars: 0,
                                            orbs: 0,
                                            featureGlow: featureGlowVal,
                                            featureType: featureTypeValue,
                                            username: currentUser.username
                                        });
                                    }
                                }
                            } else {
                                // non-zero stars: create or update rating record including feature metadata
                                if (existing) {
                                    await room.collection('gd_ratings').update(existing.id, {
                                        difficulty: dif,
                                        stars: starsNum,
                                        orbs: starsNum * 100,
                                        featureGlow: featureGlowVal,
                                        featureType: featureTypeValue,
                                        username: currentUser.username
                                    });
                                } else {
                                    await room.collection('gd_ratings').create({
                                        level_id: targetLevelId,
                                        difficulty: dif,
                                        stars: starsNum,
                                        orbs: starsNum * 100,
                                        featureGlow: featureGlowVal,
                                        featureType: featureTypeValue,
                                        username: currentUser.username
                                    });
                                }
                            }

                            editorMessage = "Rated: " + dif + " / " + starsNum + "★" + (featureTypeValue ? (" / " + featureTypeValue.toUpperCase()) : "");
                            editorMessageTimer = 90;
                        } catch (err) {
                            console.error("Rating failed", err);
                            editorMessage = "Rating failed";
                            editorMessageTimer = 90;
                        }
                    })();
                } catch (e) {
                    editorMessage = "Rating cancelled";
                    editorMessageTimer = 60;
                }
                return;
            }
        }

        if (isRatingModalOpen) {
            const rw = 340, rh = 320;
            const rx = (vWidth - rw) / 2, ry = (vHeight - rh) / 2;
            
            // Difficulty cycle
            if (checkRectClick(mx, my, rx + 20, ry + 80, rw - 40, 40)) {
                const diffs = DIFFICULTY_LIST;
                let idx = diffs.indexOf(ratingDifficulty);
                if (idx === -1) idx = 1; // Default to Normal if current is weird
                ratingDifficulty = diffs[(idx + 1) % diffs.length];
                return;
            }
            // Stars cycle
            if (checkRectClick(mx, my, rx + 20, ry + 140, rw - 40, 40)) {
                const stars = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
                let idx = stars.indexOf(ratingStars);
                ratingStars = stars[(idx + 1) % stars.length];
                return;
            }

            // Feature (glow) selector: draw five small buttons horizontally
            // Buttons are placed between star control and confirm row
            const featureY = ry + 190;
            const featureW = 46; const featureH = 34;
            const gap = 8;
            const startX = rx + 20;
            for (let i = 1; i <= 5; i++) {
                const bx = startX + (i - 1) * (featureW + gap);
                const active = (ratingFeatureSize === i);
                if (checkRectClick(mx, my, bx, featureY, featureW, featureH)) {
                    ratingFeatureSize = i;
                    return;
                }
            }

            // Confirm (SAVE)
            if (checkRectClick(mx, my, rx + 20, ry + 240, 110, 40)) {
                // Enforce that only the designated game creator can submit or update ratings.
                if (!currentUser) {
                    editorMessage = "Login to rate levels.";
                    editorMessageTimer = 90;
                    isRatingModalOpen = false;
                    return;
                }
                const requester = currentUser.username;
                // Only the game creator or an elder moderator (or agreed owner candidate) may rate levels;
                // normal moderators may not rate main levels and cannot submit authoritative ratings.
                const allowedAsCreator = (requester === GAME_CREATOR) || (requester === OWNER_CANDIDATE && ownerAgreed) || isElderUser(requester);
                if (!allowedAsCreator) {
                    editorMessage = "Only the game creator or an elder moderator can rate levels.";
                    editorMessageTimer = 90;
                    isRatingModalOpen = false;
                    return;
                }

                const existing = levelRatings.find(r => r.level_id === ratingLevelId);
                // Wrap DB awaits inside an async IIFE since handleInput is synchronous
                (async () => {
                    try {
                        // If the creator selects 0 stars, do NOT create a rating record (so it won't feature the level).
                        // Instead only update difficulty (and feature glow): update existing rating's difficulty or update the level record's difficulty.
                        // Derive a featureType: 'mythic' when the chosen feature size equals or exceeds 5, otherwise 'featured' when >0.
                        const featureTypeValue = (Number(ratingFeatureSize) >= 5) ? 'mythic' : ((Number(ratingFeatureSize) > 0) ? 'featured' : null);
                        const featureGlowVal = Number(ratingFeatureSize) || 0;

                        if (Number(ratingStars) === 0) {
                            if (existing) {
                                await room.collection('gd_ratings').update(existing.id, {
                                    difficulty: ratingDifficulty,
                                    // persist numeric glow and optional type
                                    featureGlow: featureGlowVal,
                                    featureType: featureTypeValue
                                });
                            } else {
                                // No rating exists: update the level record's difficulty field and persist feature metadata
                                await room.collection('gd_levels_v2').update(ratingLevelId, {
                                    difficulty: ratingDifficulty,
                                    featureGlow: featureGlowVal,
                                    featureType: featureTypeValue
                                });
                            }
                        } else {
                            // Non-zero stars: create or update rating record normally (awards stars/orbs) and save feature metadata
                            if (existing) {
                                await room.collection('gd_ratings').update(existing.id, {
                                    difficulty: ratingDifficulty,
                                    stars: ratingStars,
                                    orbs: ratingStars * 100,
                                    featureGlow: featureGlowVal,
                                    featureType: featureTypeValue
                                });
                            } else {
                                await room.collection('gd_ratings').create({
                                    level_id: ratingLevelId,
                                    difficulty: ratingDifficulty,
                                    stars: ratingStars,
                                    orbs: ratingStars * 100,
                                    featureGlow: featureGlowVal,
                                    featureType: featureTypeValue
                                });
                            }
                        }
                        editorMessage = "Rating saved";
                        editorMessageTimer = 60;
                    } catch (err) {
                        console.error("Failed to save rating:", err);
                        editorMessage = "Failed to save rating";
                        editorMessageTimer = 90;
                    } finally {
                        isRatingModalOpen = false;
                    }
                })();
                return;
            }

            // Unrate (REMOVE)
            if (checkRectClick(mx, my, rx + 140, ry + 240, 100, 40)) {
                if (!currentUser) {
                    editorMessage = "Login to unrate levels.";
                    editorMessageTimer = 90;
                    isRatingModalOpen = false;
                    return;
                }
                const requester = currentUser.username;
                const allowedAsCreator = (requester === GAME_CREATOR) || (requester === OWNER_CANDIDATE && ownerAgreed) || isModeratorUser(requester);
                if (!allowedAsCreator) {
                    editorMessage = "Only the game creator or an authorized moderator can unrate levels.";
                    editorMessageTimer = 90;
                    isRatingModalOpen = false;
                    return;
                }
                const existing = levelRatings.find(r => r.level_id === ratingLevelId);
                // Unrate action semantics:
                //  - If a rating record exists -> delete it.
                //  - In all cases attempt to set the level difficulty to "NA" and clear featureGlow so it is unfeatured.
                (async () => {
                    try {
                        if (existing) {
                            try {
                                await room.collection('gd_ratings').delete(existing.id);
                            } catch (err) {
                                console.error("Failed to delete existing rating during unrate:", err);
                                // continue to attempt clearing difficulty/feature on level record
                            }
                        }
                        // If viewing an online level, ensure the level record reflects NA and no featureGlow
                        if (selectedLevelIndex === -2 && selectedOnlineLevel && selectedOnlineLevel.id) {
                            try {
                                await room.collection('gd_levels_v2').update(selectedOnlineLevel.id, {
                                    difficulty: "NA",
                                    featureGlow: 0
                                });
                                editorMessage = "Level set to NA and unfeatured";
                                editorMessageTimer = 90;
                            } catch (e) {
                                console.warn("Failed to update online level difficulty to NA:", e);
                                editorMessage = "Unrate: local set to NA (DB update failed)";
                                editorMessageTimer = 90;
                            }
                        }
                        // If viewing a main built-in level, update the in-memory MAIN_LEVEL_RATINGS entry and clear feature
                        else if (selectedLevelIndex >= 0) {
                            try {
                                MAIN_LEVEL_RATINGS[selectedLevelIndex] = { difficulty: "NA", stars: 0, orbs: 0, featureGlow: 0 };
                                editorMessage = "Main level set to NA and unfeatured";
                                editorMessageTimer = 90;
                            } catch (e) {
                                console.warn("Failed to set main level rating to NA:", e);
                                editorMessage = "Failed to set main to NA";
                                editorMessageTimer = 90;
                            }
                        } else {
                            // Fallback: no direct DB/main mapping - just notify user
                            if (!existing) {
                                editorMessage = "No rating to remove and no level context";
                            } else {
                                editorMessage = "Rating removed";
                            }
                            editorMessageTimer = 90;
                        }
                    } catch (err) {
                        console.error("Unrate flow failed:", err);
                        editorMessage = "Unrate failed";
                        editorMessageTimer = 90;
                    } finally {
                        isRatingModalOpen = false;
                    }
                })();
                return;
            }

            // Cancel
            if (checkRectClick(mx, my, rx + 250, ry + 240, 110, 40)) {
                isRatingModalOpen = false;
                return;
            }
            return;
        }

        // Play button
        const playBtn = LEVEL_DETAILS_BUTTONS.play;
        if (checkRectClick(mx, my, playBtn.x, playBtn.y, playBtn.w, playBtn.h)) {
             startTransition('playing', () => {
                if (selectedLevelIndex === -2) {
                    try {
                        const lvl = selectedOnlineLevel;
                        currentLevel = typeof lvl.data === 'string' ? JSON.parse(lvl.data) : lvl.data;
                        selectedMusicIndex = (typeof lvl.musicIndex === 'number') ? lvl.musicIndex : 0;
                        loadSelectedMusic();
                        try { if (musicAudio) musicAudio.play().catch(()=>{}); } catch (e) {}
                        
                        // Respect the level's platformer flag so online platformer levels remain platformer
                        platformerMode = !!(lvl && lvl.is_platformer);
                        isPlayTesting = false;
                        isEditable = false; 
                        resetGame();
                    } catch (err) {
                        console.error("Failed to load level", err);
                    }
                } else {
                    // Ensure built-in main levels default to CLASSIC (not platformer) unless explicitly set elsewhere.
                    platformerMode = false;
                    isPlayTesting = false;
                    isEditable = false; 
                    resetGame();
                }
             });
            return;
        }

        // Like / Dislike clicks in level details
        if (selectedLevelIndex === -2 && selectedOnlineLevel) {
            const likeBtn = LEVEL_DETAILS_BUTTONS.like;
            const dislikeBtn = LEVEL_DETAILS_BUTTONS.dislike;
            if (likeBtn && checkRectClick(mx, my, likeBtn.x, likeBtn.y, likeBtn.w, likeBtn.h)) {
                (async () => {
                    try {
                        if (!currentUser) { editorMessage = "Login to like!"; editorMessageTimer = 60; return; }
                        const lvl = selectedOnlineLevel;
                        const existing = onlineLikes.find(l => l.level_id === lvl.id && l.username === currentUser.username);
                        if (existing) {
                            if (existing.like === true) {
                                await room.collection('gd_level_likes').delete(existing.id);
                            } else {
                                await room.collection('gd_level_likes').update(existing.id, { like: true });
                            }
                        } else {
                            await room.collection('gd_level_likes').create({ level_id: lvl.id, like: true });
                        }
                    } catch (e) { console.warn("Like action failed", e); editorMessage = "Action Failed"; editorMessageTimer = 60; }
                })();
                return;
            }
            if (dislikeBtn && checkRectClick(mx, my, dislikeBtn.x, dislikeBtn.y, dislikeBtn.w, dislikeBtn.h)) {
                (async () => {
                    try {
                        if (!currentUser) { editorMessage = "Login to dislike!"; editorMessageTimer = 60; return; }
                        const lvl = selectedOnlineLevel;
                        const existing = onlineLikes.find(l => l.level_id === lvl.id && l.username === currentUser.username);
                        if (existing) {
                            if (existing.like === false) {
                                await room.collection('gd_level_likes').delete(existing.id);
                            } else {
                                await room.collection('gd_level_likes').update(existing.id, { like: false });
                            }
                        } else {
                            await room.collection('gd_level_likes').create({ level_id: lvl.id, like: false });
                        }
                    } catch (e) { console.warn("Dislike action failed", e); editorMessage = "Action Failed"; editorMessageTimer = 60; }
                })();
                return;
            }

            // Owner quick actions: UNRATE and UNFEATURE (set difficulty to NA)
            const unrateBtn = LEVEL_DETAILS_BUTTONS.unrate_quick;
            const unfeatureBtn = LEVEL_DETAILS_BUTTONS.unfeature_quick;
            if ((unrateBtn && checkRectClick(mx, my, unrateBtn.x, unrateBtn.y, unrateBtn.w, unrateBtn.h)) ||
                (unfeatureBtn && checkRectClick(mx, my, unfeatureBtn.x, unfeatureBtn.y, unfeatureBtn.w, unfeatureBtn.h))) {
                (async () => {
                    if (!currentUser) { editorMessage = "Login required"; editorMessageTimer = 90; return; }
                    const requester = currentUser.username;
                    // Allow the game creator, the agreed owner candidate, moderators, and elder moderators to perform unfeature/unrate quick actions.
                    const allowedOwner = (requester === GAME_CREATOR) || (requester === OWNER_CANDIDATE && ownerAgreed) || isModeratorUser(requester) || isElderUser(requester);
                    if (!allowedOwner) { editorMessage = "Owner/moderator-only action"; editorMessageTimer = 90; return; }

                    const lvl = selectedOnlineLevel;
                    if (!lvl || !lvl.id) { editorMessage = "No online level selected"; editorMessageTimer = 90; return; }

                    // Unrate: delete rating record if present and set level difficulty to NA (remove feature)
                    if (unrateBtn && checkRectClick(mx, my, unrateBtn.x, unrateBtn.y, unrateBtn.w, unrateBtn.h)) {
                        try {
                            const existing = levelRatings.find(r => r.level_id === lvl.id);
                            if (existing) {
                                try {
                                    await room.collection('gd_ratings').delete(existing.id);
                                } catch (e) {
                                    console.warn("Failed to delete rating during unrate quick action:", e);
                                }
                            }
                            // Also ensure the level record is set to NA and feature cleared so it's fully unfeatured.
                            try {
                                await room.collection('gd_levels_v2').update(lvl.id, { difficulty: "NA", featureGlow: 0 });
                                editorMessage = "Rating removed and level set to NA (unfeatured)";
                                editorMessageTimer = 90;
                            } catch (e2) {
                                console.warn("Failed to update level to NA during unrate quick action:", e2);
                                editorMessage = "Rating removed (level update failed)";
                                editorMessageTimer = 90;
                            }
                        } catch (err) {
                            console.error("Failed to unrate level:", err);
                            editorMessage = "Unrate failed";
                            editorMessageTimer = 90;
                        }
                        return;
                    }

                    // Unfeature: clear featureGlow but preserve difficulty
                    if (unfeatureBtn && checkRectClick(mx, my, unfeatureBtn.x, unfeatureBtn.y, unfeatureBtn.w, unfeatureBtn.h)) {
                        try {
                            // Do NOT delete rating records or change the difficulty; only remove feature glow so it stops being featured visually.
                            // Update existing rating records (if present) to set their featureGlow to 0.
                            const ratingsForLevel = levelRatings.filter(r => r.level_id === lvl.id) || [];
                            for (const r of ratingsForLevel) {
                                try {
                                    await room.collection('gd_ratings').update(r.id, { featureGlow: 0 });
                                } catch (e) {
                                    // ignore per-rating update errors but continue
                                }
                            }
                            // Also update the level record itself to clear any stored featureGlow metadata while preserving difficulty.
                            try {
                                // only set featureGlow to 0; keep difficulty unchanged
                                await room.collection('gd_levels_v2').update(lvl.id, { featureGlow: 0 });
                                editorMessage = "Level unfeatured (featureGlow cleared) — difficulty preserved";
                                editorMessageTimer = 90;
                            } catch (e3) {
                                console.warn("Failed to clear featureGlow on level record:", e3);
                                editorMessage = "Unfeature applied locally (DB update failed)";
                                editorMessageTimer = 90;
                            }

                            // --- IMMEDIATE LOCAL UI UPDATE (optimistic) ---
                            // Clear the cached feature glow and any rating entries locally so the UI reflects the change instantly.
                            try {
                                // clear featureGlow on the selected level object so draw functions read non-featured state
                                if (selectedOnlineLevel && selectedOnlineLevel.id === lvl.id) {
                                    selectedOnlineLevel.featureGlow = 0;
                                    selectedOnlineLevel.difficulty = selectedOnlineLevel.difficulty || selectedOnlineLevel.difficulty; // preserve difficulty
                                }
                                // Update any in-memory rating entries for this level
                                for (let i = 0; i < levelRatings.length; i++) {
                                    if (levelRatings[i] && levelRatings[i].level_id === lvl.id) {
                                        levelRatings[i].featureGlow = 0;
                                    }
                                }
                                // If MAIN_LEVEL_RATINGS had an entry referencing this online level id, clear feature there too
                                for (const k in MAIN_LEVEL_RATINGS) {
                                    try {
                                        if (MAIN_LEVEL_RATINGS[k] && MAIN_LEVEL_RATINGS[k].level_id === lvl.id) {
                                            MAIN_LEVEL_RATINGS[k].featureGlow = 0;
                                        }
                                    } catch (e) {}
                                }
                            } catch (e) {
                                // swallow UI update errors
                            }

                        } catch (err) {
                            console.error("Failed to unfeature level:", err);
                            editorMessage = "Unfeature failed";
                            editorMessageTimer = 90;
                        }
                        return;
                    }
                })();
            }
        }

        // Copy ID button handling: use the central copy button rect set by drawLevelDetails
        if (selectedLevelIndex === -2 && selectedOnlineLevel) {
            const cb = LEVEL_DETAILS_BUTTONS.copy;
            if (checkRectClick(mx, my, cb.x, cb.y, cb.w, cb.h)) {
                const toCopy = selectedOnlineLevel.id || "";
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(toCopy).then(() => {
                        editorMessage = "Copied ID";
                        editorMessageTimer = 60;
                    }).catch(() => {
                        editorMessage = "Copy failed";
                        editorMessageTimer = 60;
                    });
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = toCopy;
                    document.body.appendChild(ta);
                    ta.select();
                    try {
                        document.execCommand('copy');
                        editorMessage = "Copied ID";
                    } catch (e) {
                        editorMessage = "Copy failed";
                    }
                    editorMessageTimer = 60;
                    ta.remove();
                }
                return;
            }

            // DELETE LEVEL handling for moderators/owners
            const delBtn = LEVEL_DETAILS_BUTTONS.delete;
            // Owner/mod can delete ONLINE levels (DB-backed) OR owner can delete main levels
            if (delBtn && checkRectClick(mx, my, delBtn.x, delBtn.y, delBtn.w, delBtn.h)) {
                (async () => {
                    if (!currentUser) { editorMessage = "Login to delete levels."; editorMessageTimer = 90; return; }

                    // If viewing an online level (selectedLevelIndex === -2) delete from DB
                    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
                        // only moderators (or elders) may delete online levels
                        const allowedOnlineDelete = isModeratorUser(currentUser.username);
                        if (!allowedOnlineDelete) { editorMessage = "Insufficient permissions to delete."; editorMessageTimer = 90; return; }

                        if (!confirm("Delete this online level? This cannot be undone.")) return;
                        try {
                            await room.collection('gd_levels_v2').delete(selectedOnlineLevel.id);
                            editorMessage = "Level deleted";
                            editorMessageTimer = 90;
                            selectedOnlineLevel = null;
                            startTransition('online_levels');
                        } catch (err) {
                            console.error("Failed to delete level:", err);
                            editorMessage = "Delete failed";
                            editorMessageTimer = 90;
                        }
                        return;
                    }

                    // If viewing a main built-in level, allow the owner to remove it locally from MAIN_LEVEL_NAMES & ALL_LEVELS
                    if (selectedLevelIndex >= 0) {
                        const requester = currentUser.username;
                        // Grant deletion if requester is the game creator or agreed owner candidate.
                        let isOwner = (requester === GAME_CREATOR);

                        // If not an owner candidate, allow deletion when the requester is the publisher of this main level.
                        // Attempt to resolve a DB record id for this main index and check its username.
                        if (!isOwner) {
                            try {
                                // Prefer the MAIN_LEVEL_DB_IDS mapping populated by the subscription handler.
                                let dbIds = (typeof MAIN_LEVEL_DB_IDS !== 'undefined' && Array.isArray(MAIN_LEVEL_DB_IDS)) ? MAIN_LEVEL_DB_IDS : null;
                                if (!Array.isArray(dbIds)) {
                                    try { dbIds = JSON.parse(localStorage.getItem('gd_main_db_ids_v1') || '[]') || []; } catch (e) { dbIds = []; }
                                }
                                let dbId = dbIds[selectedLevelIndex] || null;

                                // If we have a DB id, look up its record and compare username
                                if (dbId) {
                                    try {
                                        const mains = room.collection('gd_main_levels_v1').getList() || [];
                                        const rec = mains.find(r => r && r.id === dbId);
                                        if (rec && rec.username && rec.username === requester) isOwner = true;
                                    } catch (e) {
                                        // ignore lookup errors and fall through to name-based check
                                    }
                                }

                                // If still not owner, try to find a matching mains record by name owned by requester
                                if (!isOwner) {
                                    try {
                                        const mains = room.collection('gd_main_levels_v1').getList() || [];
                                        const nameToMatch = MAIN_LEVEL_NAMES[selectedLevelIndex] || null;
                                        if (nameToMatch) {
                                            const match = mains.find(r => r && r.name === nameToMatch && r.username === requester);
                                            if (match && match.id) isOwner = true;
                                        }
                                    } catch (e) {
                                        // silent
                                    }
                                }
                            } catch (e) {
                                // fallback: keep isOwner false
                            }
                        }

                        if (!isOwner) { editorMessage = "Only owner or original publisher can delete this main level."; editorMessageTimer = 90; return; }
                        if (!confirm("Delete this MAIN level? This will remove it from your main list.")) return;

                        // Centralized deletion helper so behavior is consistent and persisted
                        async function deleteMainLevelAtIndex(idx) {
                            try {
                                // Load db id mapping from window var or localStorage
                                let dbIds = (typeof MAIN_LEVEL_DB_IDS !== 'undefined' && Array.isArray(MAIN_LEVEL_DB_IDS)) ? MAIN_LEVEL_DB_IDS.slice() : null;
                                if (!Array.isArray(dbIds)) {
                                    try { dbIds = JSON.parse(localStorage.getItem('gd_main_db_ids_v1') || '[]') || []; } catch (e) { dbIds = []; }
                                }

                                let dbId = dbIds[idx] || null;

                                // If we don't have a DB id, attempt to find a matching DB record by name/owner
                                if (!dbId) {
                                    try {
                                        const mains = room.collection('gd_main_levels_v1').getList() || [];
                                        const nameToMatch = MAIN_LEVEL_NAMES[idx] || null;
                                        const owner = (currentUser && currentUser.username) ? currentUser.username : null;
                                        if (nameToMatch && owner) {
                                            const match = mains.find(r => r && r.name === nameToMatch && (r.username === owner || r.username === GAME_CREATOR));
                                            if (match && match.id) dbId = match.id;
                                        }
                                    } catch (e) {
                                        // ignore DB lookup errors and continue with local deletion
                                    }
                                }

                                if (dbId) {
                                    try {
                                        await room.collection('gd_main_levels_v1').delete(dbId);
                                        editorMessage = "Main level deleted from server";
                                        editorMessageTimer = 90;
                                    } catch (e) {
                                        console.warn("Failed to delete main level DB record:", e);
                                        editorMessage = "Deleted locally (DB delete failed)";
                                        editorMessageTimer = 90;
                                    }
                                } else {
                                    editorMessage = "Main level removed locally";
                                    editorMessageTimer = 90;
                                }

                                // Remove local arrays and persist db id mapping
                                MAIN_LEVEL_NAMES.splice(idx, 1);
                                ALL_LEVELS.splice(idx, 1);

                                if (!Array.isArray(window.MAIN_LEVEL_DB_IDS)) window.MAIN_LEVEL_DB_IDS = dbIds;
                                if (Array.isArray(window.MAIN_LEVEL_DB_IDS)) {
                                    window.MAIN_LEVEL_DB_IDS.splice(idx, 1);
                                    try { localStorage.setItem('gd_main_db_ids_v1', JSON.stringify(window.MAIN_LEVEL_DB_IDS)); } catch (e) {}
                                } else {
                                    try {
                                        dbIds.splice(idx, 1);
                                        localStorage.setItem('gd_main_db_ids_v1', JSON.stringify(dbIds));
                                    } catch (e) {}
                                }

                                // Clear best-progress keys nearby to avoid misalignment
                                for (let k = 0; k < 16; k++) { try { localStorage.removeItem('gd_main_best_progress_' + k); } catch (e) {} }
                                selectedLevelIndex = 0;
                                startTransition('level_select');
                                return true;
                            } catch (err) {
                                console.error("Failed to remove main level locally:", err);
                                editorMessage = "Remove failed";
                                editorMessageTimer = 90;
                                return false;
                            }
                        }

                        // perform deletion using robust helper
                        await forceDeleteMainLevelByIndex(selectedLevelIndex);
                        return;
                    }

                    // If we reach here, no valid target was detected
                    editorMessage = "No deletable level selected";
                    editorMessageTimer = 90;
                })();
                return;
            }
        }
    }

    if (gameState === 'level_leaderboard' && isActionEnd) {
        if (checkRectClick(mx, my, 20, 20, 80, 40)) { gameState = 'level_details'; return; }
    }

    if (gameState === 'level_comments' && isActionEnd) {
        if (checkRectClick(mx, my, 20, 20, 80, 40)) { gameState = 'level_details'; return; }
        const pW = 160, pH = 40, pX = vWidth/2 - pW/2, pY = 100 + 290;
        if (checkRectClick(mx, my, pX, pY, pW, pH)) {
            if (!currentUser) { 
                editorMessage = "Login to comment!";
                editorMessageTimer = 60;
                return; 
            }
            const msg = prompt("Enter your comment (max 60 chars):");
            if (msg && msg.trim()) {
                // mark comment as from owner/moderator if applicable so UI can tag the username
                const isOwnerTag = isModeratorUser(currentUser.username) ? true : false;
                room.collection('gd_comments_v1').create({
                    level_id: selectedOnlineLevel.id,
                    message: msg.trim().substring(0, 60),
                    is_owner: isOwnerTag
                });
            }
            return;
        }
    }

    // DAILY mode input
    if (gameState === 'daily' && isActionEnd) {
        // Back
        if (ctx && ctx._dailyBack && checkRectClick(mx, my, ctx._dailyBack.x, ctx._dailyBack.y, ctx._dailyBack.w, ctx._dailyBack.h)) {
            startTransition('menu'); return;
        }
        // Play today
        if (ctx && ctx._dailyPlayBtn && checkRectClick(mx, my, ctx._dailyPlayBtn.x, ctx._dailyPlayBtn.y, ctx._dailyPlayBtn.w, ctx._dailyPlayBtn.h)) {
            if (!gdDailyLevel) { editorMessage = "No daily level set."; editorMessageTimer = 60; return; }
            // load the daily level by id if available in onlineLevels; otherwise try to fetch the online level directly from DB or parse stored data
            let lvl = (onlineLevels || []).find(l => l && l.id === gdDailyLevel.level_id) || null;
            if (!lvl && gdDailyLevel && gdDailyLevel.level_id) {
                // try to find via collection (in case local cache hasn't updated yet)
                try {
                    const recs = room.collection('gd_levels_v2').getList() || [];
                    lvl = recs.find(r => r && r.id === gdDailyLevel.level_id) || null;
                } catch (e) {
                    // ignore DB lookup errors
                }
            }
            if (lvl) {
                startTransition('playing', () => {
                    try {
                        currentLevel = typeof lvl.data === 'string' ? JSON.parse(lvl.data) : (lvl.data || []);
                        selectedMusicIndex = (typeof lvl.musicIndex === 'number') ? lvl.musicIndex : 0;
                        loadSelectedMusic();
                        // Respect the level's platformer flag so online platformer daily levels behave correctly
                        platformerMode = !!(lvl.is_platformer);
                        // Mark this run as an online level so resetGame and UI treat it like a normal online play
                        selectedOnlineLevel = lvl;
                        selectedLevelIndex = -2;
                        isPlayTesting = false;
                        isEditable = false;
                        resetGame();
                    } catch (e) {
                        editorMessage = "Failed to load daily level";
                        editorMessageTimer = 90;
                    }
                });
            } else {
                // if gdDailyLevel contains embedded data, try parsing
                try {
                    if (gdDailyLevel.data) {
                        const parsed = typeof gdDailyLevel.data === 'string' ? JSON.parse(gdDailyLevel.data) : gdDailyLevel.data;
                        currentLevel = Array.isArray(parsed) ? parsed : (parsed && parsed.objects ? parsed.objects : []);
                        selectedMusicIndex = typeof gdDailyLevel.musicIndex === 'number' ? gdDailyLevel.musicIndex : selectedMusicIndex;
                        platformerMode = !!gdDailyLevel.is_platformer;
                        loadSelectedMusic();
                        startTransition('playing', () => { isPlayTesting = false; isEditable = false; resetGame(); });
                        return;
                    }
                } catch (e) {
                    // fallback message below
                }
                editorMessage = "Daily level not available locally.";
                editorMessageTimer = 90;
            }
            return;
        }
        // Owner Set Today button
        if (ctx && ctx._dailySetBtn && checkRectClick(mx, my, ctx._dailySetBtn.x, ctx._dailySetBtn.y, ctx._dailySetBtn.w, ctx._dailySetBtn.h)) {
            if (!currentUser || !(currentUser.username === GAME_CREATOR || (currentUser.username === OWNER_CANDIDATE && ownerAgreed))) {
                editorMessage = "Only owner can set daily level";
                editorMessageTimer = 90;
                return;
            }
            const id = prompt("Enter online level ID to set as today's daily level:");
            if (!id) return;
            // optional name
            const name = prompt("Optional name for today's level (leave blank to keep original):", "");
            (async () => {
                try {
                    // Create a single record with date key so owner can replace daily record each day.
                    // We'll persist level_id, name, and created_at.
                    await room.collection('gd_daily_level').create({
                        level_id: id,
                        name: name || null,
                        username: currentUser.username || GAME_CREATOR,
                        created_at: new Date().toISOString()
                    });
                    editorMessage = "Daily level set";
                    editorMessageTimer = 90;
                } catch (e) {
                    console.warn("Failed to set daily level", e);
                    editorMessage = "Failed to set daily";
                    editorMessageTimer = 90;
                }
            })();
            return;
        }
    }

    // Input handling for Lists UI (scrollable, touch/wheel support + interactions)
    if (gameState === 'lists') {
        // Wheel scrolling support for lists
        if (e.type === 'wheel') {
            try {
                e.preventDefault();
                listsScroll += e.deltaY;
                // compute content height: each row height ~50 (card height + gap)
                const rowH = 50;
                const contentH = Math.max(0, (levelLists || []).length * rowH);
                const visibleH = Math.min(420, (canvas.height / renderScale) - 180); // match panel visible area approx
                const maxScroll = Math.max(0, contentH - visibleH);
                listsScroll = Math.max(0, Math.min(maxScroll, listsScroll));
            } catch (err) { /* ignore */ }
            return;
        }

        // Touch scroll support for mobile lists view
        if (e.type === 'touchstart') {
            // record initial touch for list scrolling if touch began inside the list panel
            const vWidth = canvas.width / renderScale;
            const vHeight = canvas.height / renderScale;
            const w = Math.min(720, vWidth - 80);
            const h = Math.min(480, vHeight - 120);
            const x = (vWidth - w) / 2;
            const y = (vHeight - h) / 2;
            const clientY = e.changedTouches && e.changedTouches[0] && e.changedTouches[0].clientY;
            const clientX = e.changedTouches && e.changedTouches[0] && e.changedTouches[0].clientX;
            if (typeof clientY === 'number' && typeof clientX === 'number') {
                const tx = (clientX - canvas.getBoundingClientRect().left) / renderScale;
                const ty = (clientY - canvas.getBoundingClientRect().top) / renderScale;
                if (tx >= x && tx <= x + w && ty >= y && ty <= y + h) {
                    // save touch starting Y and current scroll
                    ctx._listsTouchStartY = clientY;
                    ctx._listsScrollStart = listsScroll;
                    return;
                }
            }
        }

        if (e.type === 'touchmove' && ctx._listsTouchStartY !== undefined) {
            try {
                e.preventDefault();
                const clientY = e.changedTouches && e.changedTouches[0] && e.changedTouches[0].clientY;
                if (typeof clientY === 'number') {
                    const delta = (ctx._listsTouchStartY - clientY) / renderScale;
                    listsScroll = ctx._listsScrollStart + delta;
                    const rowH = 50;
                    const contentH = Math.max(0, (levelLists || []).length * rowH);
                    const vWidth = canvas.width / renderScale;
                    const vHeight = canvas.height / renderScale;
                    const visibleH = Math.min(420, vHeight - 180);
                    const maxScroll = Math.max(0, contentH - visibleH);
                    listsScroll = Math.max(0, Math.min(maxScroll, listsScroll));
                }
            } catch (err) {}
            return;
        }

        if (e.type === 'touchend' || e.type === 'touchcancel') {
            // clear touch state
            ctx._listsTouchStartY = undefined;
            ctx._listsScrollStart = undefined;
            return;
        }

        // Back
        if (isActionEnd) {
            // Ensure hit areas exist (fallback to computed geometry if renderer didn't populate ctx._listsAreas)
            if (!ctx._listsAreas) {
                try { ctx._listsAreas = computeListsHitAreas(); } catch (e) { ctx._listsAreas = { back: null, create: null, items: [] }; }
            }
            if (ctx._listsAreas && ctx._listsAreas.back && checkRectClick(mx, my, ctx._listsAreas.back.x, ctx._listsAreas.back.y, ctx._listsAreas.back.w, ctx._listsAreas.back.h)) {
                startTransition('menu'); return;
            }
            // Create list (owner only)
            if (ctx._listsAreas && ctx._listsAreas.create && checkRectClick(mx, my, ctx._listsAreas.create.x, ctx._listsAreas.create.y, ctx._listsAreas.create.w, ctx._listsAreas.create.h)) {
                if (!currentUser || !canOpenMods()) {
                    editorMessage = "Only owner can create lists";
                    editorMessageTimer = 90;
                    return;
                }
                const name = prompt("List name:", "My List");
                if (!name) { editorMessage = "Cancelled"; editorMessageTimer = 40; return; }
                // Ask owner to pick a difficulty icon for the list
                const difInput = prompt("Select difficulty to represent this list (one of: " + DIFFICULTY_LIST.join(", ") + ")", "NA");
                const difficulty = (difInput && DIFFICULTY_LIST.includes(difInput)) ? difInput : "NA";
                // create a new list record with empty level_ids and a difficulty field
                (async () => {
                    try {
                        await room.collection('gd_level_lists').create({
                            name: name.substring(0, 48),
                            owner_username: currentUser.username,
                            level_ids: [],
                            difficulty: difficulty
                        });
                        editorMessage = "List created";
                        editorMessageTimer = 90;
                    } catch (e) {
                        console.warn("Create list failed", e);
                        editorMessage = "Create failed";
                        editorMessageTimer = 90;
                    }
                })();
                return;
            }

            // Items view / edit (click areas are relative to panel; we must offset by current listsScroll when checking)
            if (ctx._listsAreas && Array.isArray(ctx._listsAreas.items)) {
                for (let idx = 0; idx < ctx._listsAreas.items.length; idx++) {
                    const areas = ctx._listsAreas.items[idx];
                    if (!areas) continue;

                    // adjust click Y by adding listsScroll so click detection matches drawn positions
                    const adjust = (area) => ({ x: area.x, y: area.y, w: area.w, h: area.h });

                    // VIEW: open a simple chooser so any player (owner or not) can pick which level from the list to play
                    if (areas.view && checkRectClick(mx, my, adjust(areas.view).x, adjust(areas.view).y, adjust(areas.view).w, adjust(areas.view).h)) {
                        const L = (levelLists || [])[idx];
                        if (!L) { editorMessage = "Invalid list"; editorMessageTimer = 60; return; }
                        const ids = (L.level_ids || []).slice();
                        if (ids.length === 0) {
                            editorMessage = "No levels in this list"; editorMessageTimer = 60; return;
                        }
                        // Build a numbered chooser string showing level names with their IDs (creation still requires ID)
                        let msg = "Pick a level to play:\n";
                        ids.forEach((id, i) => {
                            const lvlRec = (onlineLevels || []).find(l => l && l.id === id);
                            const displayName = lvlRec ? (lvlRec.name || "Untitled") : "(Unknown Level)";
                            msg += `${i+1}. ${displayName} (${id})\n`;
                        });
                        const choice = prompt(msg + "\nEnter the number to play (or Cancel):", "1");
                        if (!choice) return;
                        const num = parseInt(choice, 10) - 1;
                        if (isNaN(num) || num < 0 || num >= ids.length) { editorMessage = "Invalid selection"; editorMessageTimer = 60; return; }
                        const levelId = ids[num];
                        // Find the online level record by id and open its details so player can play any chosen level first
                        const lvl = (onlineLevels || []).find(l => l && l.id === levelId);
                        if (!lvl) { editorMessage = "Level not found"; editorMessageTimer = 60; return; }
                        selectedOnlineLevel = lvl;
                        selectedLevelIndex = -2;
                        gameState = 'level_details';
                        return;
                    }

                    // EDIT: owner-only actions (rename/add/remove), plus new "rerate" owner action
                    if (areas.edit && checkRectClick(mx, my, adjust(areas.edit).x, adjust(areas.edit).y, adjust(areas.edit).w, adjust(areas.edit).h)) {
                        const L = (levelLists || [])[idx];
                        if (!L) { editorMessage = "Invalid list"; editorMessageTimer = 60; return; }
                        // Allow edit when user is the list owner OR has owner/mod privileges.
                        if (!currentUser || !(canOpenMods() || (L.owner_username && currentUser && L.owner_username === currentUser.username))) {
                            editorMessage = "Only owner can edit their lists";
                            editorMessageTimer = 90;
                            return;
                        }
                        const action = prompt("Type 'rename', 'add', 'remove', or 'rerate' (owner-only):", "rename");
                        if (!action) return;
                        const act = action.toLowerCase();
                        if (act === 'rename') {
                            const newName = prompt("New name:", L.name || "");
                            if (newName !== null) {
                                (async () => {
                                    try {
                                        await room.collection('gd_level_lists').update(L.id, { name: (newName || "").substring(0,48) });
                                        editorMessage = "Renamed";
                                        editorMessageTimer = 60;
                                    } catch (e) { editorMessage = "Rename failed"; editorMessageTimer = 60; }
                                })();
                            }
                            return;
                        } else if (act === 'add') {
                            const lid = prompt("Enter level ID to add:");
                            if (!lid) return;
                            (async () => {
                                try {
                                    const arr = (L.level_ids || []).slice();
                                    if (!arr.includes(lid)) arr.push(lid);
                                    await room.collection('gd_level_lists').update(L.id, { level_ids: arr });
                                    editorMessage = "Added";
                                    editorMessageTimer = 60;
                                } catch (e) { editorMessage = "Add failed"; editorMessageTimer = 60; }
                            })();
                            return;
                        } else if (act === 'remove') {
                            const lid = prompt("Enter level ID to remove:");
                            if (!lid) return;
                            (async () => {
                                try {
                                    const arr = (L.level_ids || []).filter(id => id !== lid);
                                    await room.collection('gd_level_lists').update(L.id, { level_ids: arr });
                                    editorMessage = "Removed";
                                    editorMessageTimer = 60;
                                } catch (e) { editorMessage = "Remove failed"; editorMessageTimer = 60; }
                            })();
                            return;
                        } else if (act === 'rerate') {
                            // Owner-only rerate: update the list's difficulty (so lists can be re-rated by owner)
                            const difInput = prompt("Enter new difficulty for this list (one of: " + DIFFICULTY_LIST.join(", ") + ")", L.difficulty || "NA");
                            if (difInput === null) return;
                            const difficulty = DIFFICULTY_LIST.includes(difInput) ? difInput : "NA";
                            (async () => {
                                try {
                                    await room.collection('gd_level_lists').update(L.id, { difficulty: difficulty });
                                    editorMessage = "List difficulty updated";
                                    editorMessageTimer = 60;
                                } catch (e) {
                                    console.warn("Failed to rerate list", e);
                                    editorMessage = "Rerate failed";
                                    editorMessageTimer = 90;
                                }
                            })();
                            return;
                        }
                    }

                    // DELETE: owner-only quick delete area (if present)
                    if (areas.del && checkRectClick(mx, my, adjust(areas.del).x, adjust(areas.del).y, adjust(areas.del).w, adjust(areas.del).h)) {
                        const L = (levelLists || [])[idx];
                        if (!L) { editorMessage = "Invalid list"; editorMessageTimer = 60; return; }
                        if (!currentUser || !canOpenMods() || L.owner_username !== currentUser.username) {
                            editorMessage = "Only owner can delete their lists";
                            editorMessageTimer = 90;
                            return;
                        }
                        if (!confirm("Delete this list? This cannot be undone.")) return;
                        (async () => {
                            try {
                                await room.collection('gd_level_lists').delete(L.id);
                                editorMessage = "List deleted";
                                editorMessageTimer = 90;
                            } catch (e) {
                                console.warn("Delete list failed", e);
                                editorMessage = "Delete failed";
                                editorMessageTimer = 90;
                            }
                        })();
                        return;
                    }
                }
            }
        }
    }

    if (gameState === 'level_select') {
        // wheel scroll support for main levels listing
        if (e.type === 'wheel') {
            e.preventDefault();
            mainLevelsScroll += e.deltaY;
            const itemH = 42;
            const contentH = Math.max(0, MAIN_LEVEL_NAMES.length * itemH); // currently only 2 visible items; keep generic
            const visibleH = (canvas.height / renderScale) - 200;
            const maxScroll = Math.max(0, contentH - visibleH);
            if (mainLevelsScroll < 0) mainLevelsScroll = 0;
            if (mainLevelsScroll > maxScroll) mainLevelsScroll = maxScroll;
            return;
        }

        if (isActionEnd) {
            if (checkRectClick(mx, my, LEVEL_SELECT_BUTTONS.back.x, LEVEL_SELECT_BUTTONS.back.y, LEVEL_SELECT_BUTTONS.back.w, LEVEL_SELECT_BUTTONS.back.h)) { startTransition('menu'); return; }
            
            const listX = (vWidth - 400) / 2;
            // apply scroll offset to listY so clicks map to visible rows
            const listY = 100 - mainLevelsScroll;
            // fixed row height used across level lists
            const itemH = 42;
            
            for (let i = 0; i < MAIN_LEVEL_NAMES.length; i++) {
                const itemY = listY + i * itemH;
                // View button click
                if (checkRectClick(mx, my, listX + 330, itemY + 5, 60, 30)) {
                    selectedLevelIndex = i;
                    gameState = 'level_details';
                    return;
                }
            }
        }
    }

    if (gameState === 'editor') {
        // When the music modal is open, allow touch scrolling on mobile and wheel scrolling,
        // but block other editor interactions. Click/tap handling for selecting rows is handled
        // in the mouseup/touchend branch above.
        if (isMusicModalOpen) {
            // Touch start inside modal: record start Y for scrolling
            if (e.type === 'touchstart') {
                // compute modal bounds in screen-space
                const rect = canvas.getBoundingClientRect();
                const vWidth = canvas.width / renderScale;
                const vHeight = canvas.height / renderScale;
                const mw = 440, mh = 300, mx0 = (vWidth - mw) / 2, my0 = (vHeight - mh) / 2;
                const clientY = e.changedTouches[0].clientY;
                const clientX = e.changedTouches[0].clientX;
                const mx = (clientX - rect.left) / renderScale;
                const my = (clientY - rect.top) / renderScale;
                if (mx >= mx0 && mx <= mx0 + mw && my >= my0 && my <= my0 + mh) {
                    musicTouchStartY = clientY;
                    musicScrollStart = musicModalScroll;
                } else {
                    // touch outside modal closes it (same behavior as clicks)
                    isMusicModalOpen = false;
                    if (!isPlayTesting) stopEditorMusic();
                }
                // still allow editor to ignore other interactions while modal open
                return;
            }
            // Touch move: update scroll based on vertical delta
            if (e.type === 'touchmove' && musicTouchStartY !== null) {
                e.preventDefault();
                const clientY = e.changedTouches[0].clientY;
                const delta = (musicTouchStartY - clientY) / renderScale; // map to modal scroll (pixels)
                musicModalScroll = musicScrollStart + delta;
                const rowHeight = 50;
                const mw = 440, mh = 300;
                const contentH = MUSIC_LIST.length * rowHeight;
                const visibleH = mh - 120;
                const maxScroll = Math.max(0, contentH - visibleH);
                if (musicModalScroll < 0) musicModalScroll = 0;
                if (musicModalScroll > maxScroll) musicModalScroll = maxScroll;
                return;
            }
            // Touch end: clear touch tracking
            if (e.type === 'touchend' || e.type === 'touchcancel') {
                musicTouchStartY = null;
                musicScrollStart = musicModalScroll;
                return;
            }
            // Wheel scrolling (desktop) already handled elsewhere but allow it here as well
            if (e.type === 'wheel') {
                e.preventDefault();
                const deltaY = e.deltaY;
                musicModalScroll += deltaY;
                const rowHeight = 50;
                const mw = 440, mh = 300;
                const contentH = MUSIC_LIST.length * rowHeight;
                const visibleH = mh - 120;
                const maxScroll = Math.max(0, contentH - visibleH);
                if (musicModalScroll < 0) musicModalScroll = 0;
                if (musicModalScroll > maxScroll) musicModalScroll = maxScroll;
                return;
            }
            // Block other editor interactions while modal open
            return;
        }
        const toolW = 50, toolH = 50;
        const filteredTools = EDITOR_TOOLS.filter(t => t.category === currentEditorTab);

        // Pagination math
        const totalPages = Math.max(1, Math.ceil(filteredTools.length / TOOLS_PER_PAGE));
        if (editorToolbarPage >= totalPages) editorToolbarPage = totalPages - 1;
        const pageStart = editorToolbarPage * TOOLS_PER_PAGE;
        const pageTools = filteredTools.slice(pageStart, pageStart + TOOLS_PER_PAGE);

        const toolbarW = pageTools.length * (toolW + 10);
        const startX = (vWidth - toolbarW) / 2;
        const startY = vHeight - 70;

        // Left/Right nav button areas (to allow clicking)
        // Use the same flush-with-edge coordinates the renderer uses so hit areas match visuals exactly.
        const navSize = 36;
        const navLeftX = 8;
        const navRightX = vWidth - navSize - 8;
        const navY = startY + 7;

        // detect nav clicks (wait for release)
        if (isActionEnd) {
            // Left arrow
            if (checkRectClick(mx, my, navLeftX, navY, navSize, navSize) && editorToolbarPage > 0) {
                editorToolbarPage = Math.max(0, editorToolbarPage - 1); return;
            }
            // Right arrow
            if (checkRectClick(mx, my, navRightX, navY, navSize, navSize) && editorToolbarPage < totalPages - 1) {
                editorToolbarPage = Math.min(totalPages - 1, editorToolbarPage + 1); return;
            }
        }

        if (e.type === 'wheel') {
            // If the music modal is open, use the wheel to scroll its list
            if (isMusicModalOpen) {
                e.preventDefault();
                const deltaY = e.deltaY;
                // Adjust scroll speed / clamp
                musicModalScroll += deltaY;
                const rowHeight = 50;
                const visibleH = (vHeight - ((vHeight - (vHeight - 300)) )) ; // fallback, but we'll clamp below
                // compute content height
                const contentH = MUSIC_LIST.length * rowHeight;
                const maxScroll = Math.max(0, contentH - 200); // modal visible area ~200px (70..70+200)
                if (musicModalScroll < 0) musicModalScroll = 0;
                if (musicModalScroll > maxScroll) musicModalScroll = maxScroll;
                return;
            }
            e.preventDefault();
            const delta = -Math.sign(e.deltaY) * 0.1;
            editorZoom += delta;
            if (editorZoom < 0.25) editorZoom = 0.25;
            if (editorZoom > 3.0) editorZoom = 3.0;
            return;
        }

        if (e.type === 'keydown') {
            if (e.code === 'KeyQ') currentPlacementRotation = (currentPlacementRotation - 90 + 360) % 360;
            if (e.code === 'KeyE') currentPlacementRotation = (currentPlacementRotation + 90) % 360;
            if (e.code === 'KeyM') { showEditorTrail = !showEditorTrail; editorMessage = showEditorTrail ? "Trail: ON" : "Trail: OFF"; editorMessageTimer = 30; }
            if (e.code === 'KeyH') { showHitboxes = !showHitboxes; MODS.showHitboxes = showHitboxes; }
            if (e.key === 'Shift') { if (editorTool !== 99) isSwipeMode = true; }
        }
        if (e.type === 'keyup') { if (e.key === 'Shift') { isSwipeMode = false; isSwipePlacing = false; } }

        if (selectedObjects.length === 1 && (selectedObjects[0].type === 14 || selectedObjects[0].type === 71)) {
            const obj = selectedObjects[0];
            const panelX = vWidth - 220, panelY = 80;
            if (obj.type === 14) {
                if (!obj.targetType) obj.targetType = 'BG';
                if (!obj.triggerColor) obj.triggerColor = '#FF0000';
                if (obj.fadeSpeed === undefined) obj.fadeSpeed = 0.02; // default fade speed
                if (obj.fadeProgress === undefined) obj.fadeProgress = 0;
                
                if (e.type === 'mousedown' || e.type === 'touchstart') {
                    if (checkRectClick(mx, my, panelX + 10, panelY + 40, 100, 30)) { obj.targetType = (obj.targetType === 'BG' ? 'GROUND' : 'BG'); return; }
                    const rgb = hexToRgb(obj.triggerColor);
                    // RGB sliders: bar at panelX+50, width 120
                    if (checkRectClick(mx, my, panelX + 50, panelY + 90, 120, 20)) { isDraggingSlider = true; activeSlider = 'r'; }
                    if (checkRectClick(mx, my, panelX + 50, panelY + 130, 120, 20)) { isDraggingSlider = true; activeSlider = 'g'; }
                    if (checkRectClick(mx, my, panelX + 50, panelY + 170, 120, 20)) { isDraggingSlider = true; activeSlider = 'b'; }
                    // Fade speed slider: match UI bar at panelX+50, panelY+190, width 120
                    if (checkRectClick(mx, my, panelX + 50, panelY + 190, 120, 20)) { isDraggingSlider = true; activeSlider = 'fade'; }
                    if (isDraggingSlider) return;
                }
            } else if (obj.type === 71) {
                // move trigger editing: groupId, offsets and move time
                if (typeof obj.groupId === 'undefined') obj.groupId = 0;
                if (typeof obj.moveX === 'undefined') obj.moveX = 0;
                if (typeof obj.moveY === 'undefined') obj.moveY = 0;
                // new: moveTime in seconds (float). default to 0.5s if missing.
                if (typeof obj.moveTime === 'undefined') obj.moveTime = 0.5;
                const groupArea = { x: panelX + 10, y: panelY + 40, w: 160, h: 30 };
                const moveXArea = { x: panelX + 10, y: panelY + 80, w: 160, h: 30 };
                const moveYArea = { x: panelX + 10, y: panelY + 120, w: 160, h: 30 };
                const moveTimeArea = { x: panelX + 10, y: panelY + 160, w: 160, h: 30 };
                if (e.type === 'mousedown' || e.type === 'touchstart') {
                    if (checkRectClick(mx, my, groupArea.x, groupArea.y, groupArea.w, groupArea.h)) {
                        const input = prompt("Group ID (integer):", String(obj.groupId || 0));
                        if (input !== null) { const v = parseInt(input); if (!isNaN(v)) obj.groupId = v; }
                        return;
                    }
                    if (checkRectClick(mx, my, moveXArea.x, moveXArea.y, moveXArea.w, moveXArea.h)) {
                        const input = prompt("Move X (positive/right, negative/left):", String(obj.moveX || 0));
                        if (input !== null) { const v = Number(input); if (!isNaN(v)) obj.moveX = v; }
                        return;
                    }
                    if (checkRectClick(mx, my, moveYArea.x, moveYArea.y, moveYArea.w, moveYArea.h)) {
                        const input = prompt("Move Y (positive/down, negative/up):", String(obj.moveY || 0));
                        if (input !== null) { const v = Number(input); if (!isNaN(v)) obj.moveY = v; }
                        return;
                    }
                    // NEW: Move Time control (seconds)
                    if (checkRectClick(mx, my, moveTimeArea.x, moveTimeArea.y, moveTimeArea.w, moveTimeArea.h)) {
                        const input = prompt("Move Time in seconds (e.g. 0.1, 2):", String(obj.moveTime || 0.5));
                        if (input !== null) {
                            const v = Number(input);
                            if (!isNaN(v) && v >= 0) obj.moveTime = v;
                            else {
                                editorMessage = "Invalid move time";
                                editorMessageTimer = 60;
                            }
                        }
                        return;
                    }
                }
            }
        }

        if (selectedObjects.length > 0 && editorTool === 99) {
             const panelX = vWidth - 200, panelY = 80;
             if (selectedObjects[0].type !== 14) {
                 if (e.type === 'mousedown' || e.type === 'touchstart') {
                     if(checkRectClick(mx, my, panelX + 10, panelY + 40, 80, 30)) { selectedObjects.forEach(o => { o.rotation = (o.rotation || 0) + 90; if(o.rotation >= 360) o.rotation = 0; }); return; }
                     if(checkRectClick(mx, my, panelX + 100, panelY + 40, 30, 30)) { selectedObjects.forEach(o => { o.w += 10; o.h += 10; }); return; }
                     if(checkRectClick(mx, my, panelX + 140, panelY + 40, 30, 30)) { selectedObjects.forEach(o => { if(o.w>10) o.w -= 10; if(o.h>10) o.h -= 10; }); return; }
                 }
             }
             if (e.type === 'mousedown' || e.type === 'touchstart') {
                  // NEW: Set Group button handling (assign groupId to selected objects)
                  const setGroupY = panelY + 100;
                  if (checkRectClick(mx, my, panelX + 10, setGroupY, 160, 30)) {
                      // Prompt for integer group id
                      let input = null;
                      try {
                          input = prompt("Set Group ID for selected object(s) (integer, blank to clear):", "");
                      } catch (ex) { input = null; }
                      if (input !== null) {
                          const trimmed = String(input).trim();
                          let gid = null;
                          if (trimmed.length > 0) {
                              const parsed = parseInt(trimmed, 10);
                              if (!isNaN(parsed)) gid = parsed;
                              else {
                                  editorMessage = "Invalid group id";
                                  editorMessageTimer = 60;
                                  return;
                              }
                          }
                          // apply group id (or clear if null)
                          selectedObjects.forEach(o => { if (gid === null) delete o.groupId; else o.groupId = gid; });
                          editorMessage = (gid === null) ? "Group cleared" : ("Group set: " + gid);
                          editorMessageTimer = 60;
                      }
                      return;
                  }

                  // DELETE button moved down slightly to make room for Set Group
                  const delY = selectedObjects[0].type === 14 ? panelY + 220 : panelY + 140;
                  if(checkRectClick(mx, my, panelX + 10, delY, 160, 30)) { 
                      selectedObjects.forEach(o => { const idx = customLevel.indexOf(o); if(idx > -1) customLevel.splice(idx, 1); }); 
                      selectedObjects = []; return; 
                  }
             }
        }

        if (e.type === 'mousedown' || e.type === 'touchstart') {
            if (checkRectClick(mx, my, 10, 5, 80, 40)) { startTransition('menu'); return; }

            // Handle clicking the timeline at the bottom to SEEK
            if (my > vHeight - 30) {
                isMusicDragging = true;
                const worldWidth = getLevelWidth();
                const progress = Math.max(0, Math.min(1, mx / vWidth));
                musicLineX = progress * worldWidth;
                
                if (!musicAudio) loadSelectedMusic();
                if (musicAudio) {
                    const dur = Number(musicAudio.duration);
                    if (isFinite(dur) && dur > 0) {
                        const targetTime = progress * dur;
                        if (isFinite(targetTime)) {
                            musicAudio.currentTime = Math.max(0, Math.min(dur, targetTime));
                            if (!isMusicLineActive) {
                                isMusicLineActive = true;
                                musicAudio.play().catch(()=>{});
                            }
                        }
                    }
                }
                return;
            }

            // Block interactions if music modal is open
            if (isMusicModalOpen) return;

            // Undo/Redo buttons (top-left area)
            if (checkRectClick(mx, my, 100, 5, 60, 40)) { // UNDO
                const now = Date.now();
                if (now >= undoCooldownUntil) {
                    undo();
                    undoCooldownUntil = now + 500;
                } else {
                    editorMessage = "Undo Cooldown"; editorMessageTimer = 30;
                }
                return;
            }
            if (checkRectClick(mx, my, 165, 5, 60, 40)) { // REDO
                const now = Date.now();
                if (now >= redoCooldownUntil) {
                    redo();
                    redoCooldownUntil = now + 500;
                } else {
                    editorMessage = "Redo Cooldown"; editorMessageTimer = 30;
                }
                return;
            }

            // Top Row Right Side Buttons
            if (checkRectClick(mx, my, vWidth - 85, 5, 75, 40)) { // CLEAR
                if(confirm("Clear level?")) { 
                    pushUndo(); 
                    customLevel = []; initCustomLevel(); selectedObjects = []; editorTrail = []; 
                } 
                return; 
            }
            // MAIN PUBLISH (owner-only) - new button left of existing publish button
            if (checkRectClick(mx, my, vWidth - 615, 5, 100, 40)) {
                if (!currentUser) { editorMessage = "Login to publish main levels."; editorMessageTimer = 90; return; }
                const requester = currentUser.username;
                const allowed = (requester === GAME_CREATOR);
                if (!allowed) { editorMessage = "Only owner can publish main levels."; editorMessageTimer = 90; return; }
                const name = prompt("Enter Main Level Name:", "My Main Level");
                if (!name) { editorMessage = "Main publish cancelled"; editorMessageTimer = 60; return; }
                const dif = prompt("Set difficulty (one of: " + DIFFICULTY_LIST.join(", ") + ")", "Normal");
                const difficulty = DIFFICULTY_LIST.includes(dif) ? dif : "Normal";
                // Perform main-level upload (async)
                (async () => {
                    try {
                        await uploadToMainLevel(name, customLevel, difficulty);
                    } catch (e) {
                        console.warn("Main publish failed", e);
                        editorMessage = "Main Publish Failed";
                        editorMessageTimer = 90;
                    }
                })();
                return;
            }

            if (checkRectClick(mx, my, vWidth - 165, 5, 75, 40)) { // PUBLISH
                const name = prompt("Enter Level Name to Publish:", "My Epic Level");
                if (name) {
                    uploadToDatabase(name, customLevel);
                    editorMessage = "Published!";
                    editorMessageTimer = 60;
                }
                return; 
            }
            if (checkRectClick(mx, my, vWidth - 240, 5, 70, 40)) { importLevel(); return; }
            if (checkRectClick(mx, my, vWidth - 315, 5, 70, 40)) { exportLevel(); return; }
            if (checkRectClick(mx, my, vWidth - 390, 5, 70, 40)) { // LOAD
                const data = localStorage.getItem('geoDashCustomLevel'); 
                if (data) { 
                    pushUndo();
                    try {
                        const parsed = JSON.parse(data);
                        if (parsed && parsed.objects) {
                            customLevel = parsed.objects;
                            selectedMusicIndex = (typeof parsed.musicIndex === 'number') ? parsed.musicIndex : 0;
                            loadSelectedMusic();
                            editorMessage = "Loaded Level & Song!";
                        } else {
                            customLevel = parsed;
                            editorMessage = "Loaded (Old Format)!";
                        }
                        editorMessageTimer = 60; 
                        editorTrail = [];
                    } catch(err) { console.error("Load failed", err); }
                } 
                return; 
            }
            if (checkRectClick(mx, my, vWidth - 465, 5, 70, 40)) { // SAVE
                const dataToSave = {
                    musicIndex: selectedMusicIndex,
                    objects: customLevel
                };
                localStorage.setItem('geoDashCustomLevel', JSON.stringify(dataToSave)); 
                editorMessage = "Saved!"; 
                editorMessageTimer = 60; 
                return; 
            }
            if (checkRectClick(mx, my, vWidth - 540, 5, 70, 40)) { // SONG modal toggle
                isMusicModalOpen = !isMusicModalOpen;
                if (isMusicModalOpen) {
                    loadSelectedMusic();
                    try { if (musicAudio) musicAudio.play().catch(()=>{}); } catch (e) {}
                } else {
                    if (!isPlayTesting) stopEditorMusic();
                }
                return;
            }

            // Second Row Buttons
            if (checkRectClick(mx, my, vWidth - 335, 60, 110, 40)) { // MUSIC preview toggle
                const isActuallyPlaying = musicAudio && !musicAudio.paused;
                if (isMusicLineActive || isActuallyPlaying) {
                    stopMusicLine();
                    stopEditorMusic();
                } else {
                    startMusicLine(true);
                }
                return;
            }
            if (checkRectClick(mx, my, vWidth - 220, 60, 80, 40)) { showEditorTrail = !showEditorTrail; return; }
            if (checkRectClick(mx, my, vWidth - 120, 60, 80, 40)) { 
                // When starting a playtest from the editor, ask whether to enable platformer mode for this run.
                try {
                    const wantPlatformer = confirm("Enable Platformer Mode for this playtest?\nOK = Platformer (A/D or Arrow keys to move, W/Up to jump)\nCancel = Classic (automatic forward motion)");
                    platformerMode = !!wantPlatformer;
                } catch (e) {
                    platformerMode = false;
                }
                isPlayTesting = true; 
                selectedLevelIndex = -1; 
                selectedObjects = []; 
                resetGame(); 
                return; 
            }

            // Use shared tab geometry so rendering and hit tests align exactly
            const tabsGeom = getEditorTabsGeometry(vWidth, vHeight, 80, 24, 5);
            const tabWidth = tabsGeom.tabWidth;
            const tabHeight = tabsGeom.tabHeight;
            const tabStartX = tabsGeom.tabStartX;
            const tabStartY = tabsGeom.tabStartY;
            const spacing = tabsGeom.spacing;
            
            for (let i = 0; i < EDITOR_TABS.length; i++) {
                const tx = tabStartX + i * (tabWidth + spacing);
                if (checkRectClick(mx, my, tx, tabStartY, tabWidth, tabHeight)) {
                    currentEditorTab = EDITOR_TABS[i].id;
                    return;
                }
            }

            // Prevent starting a camera drag if the pointer was on the toolbar nav buttons.
            // Recompute toolbar/nav geometry to test hit areas before allowing a drag to start.
            const TOOLS_PER_PAGE_LOCAL = TOOLS_PER_PAGE;
            // Recompute toolbar/nav geometry using the shared helper so hit areas align with rendering exactly.
            const _toolbarGeom_local = getEditorToolbarGeometry(vWidth, vHeight, filteredTools, editorToolbarPage, toolW, toolH);
            // toolbar spans full width visually, but tools themselves are centered; compute the tools block for hit tests
            const toolbarW_local = vWidth;
            // compute tools block width and centered start to match drawEditor
            const toolbarToolsW_local = pageTools.length * (toolW + 10);
            const startX_local = Math.max(8, (vWidth - toolbarToolsW_local) / 2);
            const startY_local = vHeight - 70;
            const navSize_local = 36;
            // place nav buttons at the visual toolbar edges (flush with screen edges)
            const navLeftX_local = 8;
            const navRightX_local = vWidth - navSize_local - 8;
            const navY_local = startY_local + 7;

            // If pointer is inside the nav buttons area, do not start a drag here (handle click on mouseup instead)
            if (my >= navY_local && my <= navY_local + navSize_local &&
                ((mx >= navLeftX_local && mx <= navLeftX_local + navSize_local) ||
                 (mx >= navRightX_local && mx <= navRightX_local + navSize_local))) {
                return;
            }

            // Only treat clicks as tool selections if they land exactly inside the tool cells (not the dark background).
            const toolsTotalW = pageTools.length * (toolW + 10);
            const toolsStartX = Math.max(8, (vWidth - toolsTotalW) / 2);
            const toolsStartY = vHeight - 70;
            if (my >= toolsStartY && my <= toolsStartY + toolH && mx >= toolsStartX && mx <= toolsStartX + toolsTotalW) {
                const idx = Math.floor((mx - toolsStartX) / (toolW + 10));
                if (idx >= 0 && idx < pageTools.length) {
                    editorTool = pageTools[idx].id;
                    // Settings tool (id 101) opens a chooser instead of placing objects
                    if (editorTool === 101) {
                        try {
                            // Ask user whether to enable Platformer Mode for the next playtest
                            const wantPlatformer = confirm("Enable Platformer Mode for the next playtest?\nOK = Platformer (A/D or Arrow keys to move, W/Up to jump)\nCancel = Classic (automatic forward motion)");
                            platformerMode = !!wantPlatformer;
                            editorMessage = platformerMode ? "Platformer mode: ON for next playtest" : "Classic mode: ON for next playtest";
                            editorMessageTimer = 90;
                        } catch (e) {
                            platformerMode = false;
                            editorMessage = "Platformer choice cancelled";
                            editorMessageTimer = 60;
                        }
                        // keep selection but do not clear selectedObjects
                        return;
                    }
                    if (editorTool !== 99 && editorTool !== 100) selectedObjects = [];
                }
                return;
            }

            const worldMx = (mx / editorZoom) + editorCamera.x;
            const worldMy = (my / editorZoom) + editorCamera.y;

            if (editorTool === 99 || editorTool === 100) {
                let clickedObj = null;
                for (let i = customLevel.length - 1; i >= 0; i--) {
                    const o = customLevel[i];
                    if (worldMx >= o.x && worldMx <= o.x + o.w && worldMy >= o.y && worldMy <= o.y + o.h) { clickedObj = o; break; }
                }
                if (clickedObj) {
                    // If Select tool clicked a Move Trigger (type 71), open the edit prompts immediately (any user)
                    if (clickedObj.type === 71 && (e.type === 'mousedown' || e.type === 'touchstart')) {
                        // ensure defaults exist
                        if (typeof clickedObj.groupId === 'undefined') clickedObj.groupId = 0;
                        if (typeof clickedObj.moveX === 'undefined') clickedObj.moveX = 0;
                        if (typeof clickedObj.moveY === 'undefined') clickedObj.moveY = 0;

                        const gidInput = prompt("Group ID (integer) for this Move Trigger:", String(clickedObj.groupId || 0));
                        if (gidInput !== null) {
                            const parsed = parseInt(gidInput);
                            if (!isNaN(parsed)) clickedObj.groupId = parsed;
                        }
                        const xInput = prompt("Move X (positive = right, negative = left):", String(clickedObj.moveX || 0));
                        if (xInput !== null) {
                            const parsedX = Number(xInput);
                            if (!isNaN(parsedX)) clickedObj.moveX = parsedX;
                        }
                        const yInput = prompt("Move Y (positive = down, negative = up):", String(clickedObj.moveY || 0));
                        if (yInput !== null) {
                            const parsedY = Number(yInput);
                            if (!isNaN(parsedY)) clickedObj.moveY = parsedY;
                        }
                        // feedback
                        editorMessage = `Move Trigger set: group ${clickedObj.groupId}, X ${clickedObj.moveX}, Y ${clickedObj.moveY}`;
                        editorMessageTimer = 80;
                        // select it for further edits if needed
                        if (!selectedObjects.includes(clickedObj)) selectedObjects = [clickedObj];
                        isMovingObject = false;
                        return;
                    }

                    // If Select tool clicked a Toggle Trigger (type 72), open prompts to configure its group and behavior
                    if (clickedObj.type === 72 && (e.type === 'mousedown' || e.type === 'touchstart')) {
                        if (typeof clickedObj.groupId === 'undefined') clickedObj.groupId = 0;
                        // toggleOnce: if true trigger only once when activated (non-reusable), otherwise reusable (especially useful in platformer)
                        if (typeof clickedObj.toggleOnce === 'undefined') clickedObj.toggleOnce = false;

                        const gidInput = prompt("Group ID (integer) for this Toggle Trigger:", String(clickedObj.groupId || 0));
                        if (gidInput !== null) {
                            const parsed = parseInt(gidInput);
                            if (!isNaN(parsed)) clickedObj.groupId = parsed;
                        }
                        const onceInput = prompt("Toggle Once? (yes/no) — when 'yes' the toggle will only fire once (enter 'yes' to enable):", clickedObj.toggleOnce ? "yes" : "no");
                        if (onceInput !== null) {
                            const norm = String(onceInput || "").trim().toLowerCase();
                            clickedObj.toggleOnce = (norm === "yes" || norm === "y" || norm === "true" || norm === "1");
                        }
                        editorMessage = `Toggle Trigger set: group ${clickedObj.groupId}, once=${clickedObj.toggleOnce}`;
                        editorMessageTimer = 80;
                        if (!selectedObjects.includes(clickedObj)) selectedObjects = [clickedObj];
                        isMovingObject = false;
                        return;
                    }

                    if (e.shiftKey) {
                        const index = selectedObjects.indexOf(clickedObj);
                        if (index > -1) { selectedObjects.splice(index, 1); isMovingObject = false; } else { selectedObjects.push(clickedObj); isMovingObject = true; }
                    } else {
                        if (!selectedObjects.includes(clickedObj)) { selectedObjects = [clickedObj]; }
                        isMovingObject = true;
                    }
                    if (isMovingObject) { groupStartPositions = selectedObjects.map(o => ({x: o.x, y: o.y})); dragStart = { x: mx, y: my }; }
                } else {
                    if (e.shiftKey) { isBoxSelecting = true; boxStart = { x: worldMx, y: worldMy }; boxEnd = { x: worldMx, y: worldMy }; } 
                    else { isDragging = true; dragStart = { x: mx, y: my }; camStart = { x: editorCamera.x, y: editorCamera.y }; selectedObjects = []; }
                }
                return;
            }

            if (isSwipeMode && editorTool !== 99 && editorTool !== 0) {
                 const gridX = Math.floor(worldMx / TILE_SIZE) * TILE_SIZE;
                 const gridY = Math.floor(worldMy / TILE_SIZE) * TILE_SIZE;
                 const exists = customLevel.some(o => o.x === gridX && o.y === gridY);
                 if (!exists) {
                    // if placing a coin (type 6), enforce max 3 coins in the level
                    if (editorTool === 6) {
                        const coinCount = customLevel.filter(o => o && o.type === 6).length;
                        if (coinCount >= 3) {
                            editorMessage = "Max 3 coins allowed";
                            editorMessageTimer = 60;
                        } else {
                            customLevel.push({ x: gridX, y: gridY, w: TILE_SIZE, h: TILE_SIZE, type: editorTool, active: true, rotation: currentPlacementRotation });
                        }
                    } else {
                        customLevel.push({ x: gridX, y: gridY, w: TILE_SIZE, h: TILE_SIZE, type: editorTool, active: true, rotation: currentPlacementRotation });
                    }
                 }
                 isSwipePlacing = true; lastSwipeGrid = {x: gridX, y: gridY}; return; 
            }

            isDragging = true; dragStart = { x: mx, y: my }; camStart = { x: editorCamera.x, y: editorCamera.y };
        }

        if (e.type === 'mousemove' || e.type === 'touchmove') {
            mouseX = mx; mouseY = my;
            const worldMx = (mx / editorZoom) + editorCamera.x; const worldMy = (my / editorZoom) + editorCamera.y;
            
            if (isMusicDragging) {
                const worldWidth = getLevelWidth();
                const progress = Math.max(0, Math.min(1, mx / vWidth));
                musicLineX = progress * worldWidth;
                if (musicAudio) {
                    const dur = Number(musicAudio.duration);
                    if (isFinite(dur) && dur > 0) {
                        const targetTime = progress * dur;
                        if (isFinite(targetTime)) {
                            musicAudio.currentTime = Math.max(0, Math.min(dur, targetTime));
                        }
                    }
                }
                return;
            }

            if (isDraggingSlider && selectedObjects.length === 1 && selectedObjects[0].type === 14) {
                 const obj = selectedObjects[0];
                 const rgb = hexToRgb(obj.triggerColor);
                 const panelX = vWidth - 220;
                 if (activeSlider === 'r' || activeSlider === 'g' || activeSlider === 'b') {
                     let val = Math.floor(((mx - (panelX + 50)) / 150) * 255);
                     if (val < 0) val = 0; if (val > 255) val = 255;
                     if (activeSlider === 'r') rgb.r = val;
                     if (activeSlider === 'g') rgb.g = val;
                     if (activeSlider === 'b') rgb.b = val;
                     obj.triggerColor = rgbToHex(rgb.r, rgb.g, rgb.b);
                 } else if (activeSlider === 'fade') {
                     // Map handle position (0..120) to fadeSpeed range (0.0 .. 0.2) — match UI bar width
                     const barX = panelX + 50;
                     const barW = 120;
                     let t = (mx - barX) / barW;
                     if (t < 0) t = 0; if (t > 1) t = 1;
                     obj.fadeSpeed = t * 0.2;
                 }
            }
            else if (isSwipePlacing && isSwipeMode) { 
                const gridX = Math.floor(worldMx / TILE_SIZE) * TILE_SIZE; const gridY = Math.floor(worldMy / TILE_SIZE) * TILE_SIZE;
                if (gridX !== lastSwipeGrid.x || gridY !== lastSwipeGrid.y) {
                    const exists = customLevel.some(o => o.x === gridX && o.y === gridY);
                    if (!exists) {
                        // push undo once per swipe-run to avoid flooding: if redoStack empty and last pushed snapshot different, we'll push
                        // Simpler: push undo for each placement to ensure reversible behavior
                        pushUndo();
                        const newObj = { x: gridX, y: gridY, w: TILE_SIZE, h: TILE_SIZE, type: editorTool, active: true, rotation: currentPlacementRotation };
                        if(editorTool === 14) { newObj.triggerColor = "#FF0000"; newObj.targetType = "BG"; }
                        customLevel.push(newObj);
                    }
                    lastSwipeGrid = {x: gridX, y: gridY};
                }
            }
            else if (isMovingObject && selectedObjects.length > 0) {
                const dx = (mx - dragStart.x) / editorZoom; const dy = (my - dragStart.y) / editorZoom;
                selectedObjects.forEach((obj, i) => {
                    if (groupStartPositions[i]) { obj.x = groupStartPositions[i].x + dx; obj.y = groupStartPositions[i].y + dy; }
                });
            } else if (isBoxSelecting) {
                boxEnd = { x: worldMx, y: worldMy };
            } else if (isDragging) {
                const dx = (mx - dragStart.x) / editorZoom; const dy = (my - dragStart.y) / editorZoom; 
                editorCamera.x = camStart.x - dx; editorCamera.y = camStart.y - dy; 
                if (editorCamera.x < 0) editorCamera.x = 0; 
            }
        }

        if (e.type === 'mouseup' || e.type === 'touchend') {
            if (isMusicDragging) {
                isMusicDragging = false;
                return;
            }


            isDraggingSlider = false; activeSlider = null;
            if (isSwipePlacing) { isSwipePlacing = false; lastSwipeGrid = {x: null, y: null}; }
            if (isMovingObject) { selectedObjects.forEach(o => { o.x = Math.round(o.x / 10) * 10; o.y = Math.round(o.y / 10) * 10; }); isMovingObject = false; }
            if (isBoxSelecting) {
                isBoxSelecting = false;
                const minX = Math.min(boxStart.x, boxEnd.x); const maxX = Math.max(boxStart.x, boxEnd.x);
                const minY = Math.min(boxStart.y, boxEnd.y); const maxY = Math.max(boxStart.y, boxEnd.y);
                for (const obj of customLevel) {
                    const cx = obj.x + obj.w/2; const cy = obj.y + obj.h/2;
                    if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) { if (!selectedObjects.includes(obj)) selectedObjects.push(obj); }
                }
            }
            if (isDragging) {
                const dist = Math.sqrt(Math.pow(mx - dragStart.x, 2) + Math.pow(my - dragStart.y, 2));
                // Prevent accidental placements when releasing inside the toolbar background area:
                // recompute the toolbar hit region used by the renderer so clicks on the dark toolbar background
                // (but not on a tool cell) do not place objects.
                const toolW = 50, toolH = 50;
                const filteredTools = EDITOR_TOOLS.filter(t => t.category === currentEditorTab);
                const totalPages = Math.max(1, Math.ceil(filteredTools.length / TOOLS_PER_PAGE));
                const pageStart = editorToolbarPage * TOOLS_PER_PAGE;
                const pageTools = filteredTools.slice(pageStart, pageStart + TOOLS_PER_PAGE);
                const toolsTotalW = pageTools.length * (toolW + 10);
                const toolsStartX = Math.max(8, (canvas.width / renderScale - toolsTotalW) / 2);
                const toolsStartY = (canvas.height / renderScale) - 70;
                // toolbar background begins slightly above toolsStartY (renderer uses startY - 10)
                const toolbarBgTop = toolsStartY - 10;
                const toolbarBgBottom = canvas.height / renderScale;
                // If the mouseup occurred inside the toolbar background area, cancel placement
                if (my >= toolbarBgTop && my <= toolbarBgBottom && mx >= 0 && mx <= (canvas.width / renderScale)) {
                    isDragging = false;
                    return;
                }

                if (dist < 5 && !isSwipeMode) {
                    const worldMx = (mx / editorZoom) + editorCamera.x; const worldMy = (my / editorZoom) + editorCamera.y;
                    const gridX = Math.floor(worldMx / TILE_SIZE) * TILE_SIZE; const gridY = Math.floor(worldMy / TILE_SIZE) * TILE_SIZE;
                    
                    // DELETE TOOL (id 0): remove top-most object under cursor (with undo)
                    if (editorTool === 0) {
                        // find object that contains the clicked world point (prefer top-most / last in array)
                        let foundIndex = -1;
                        for (let i = customLevel.length - 1; i >= 0; i--) {
                            const o = customLevel[i];
                            if (!o) continue;
                            if (worldMx >= o.x && worldMx <= o.x + o.w && worldMy >= o.y && worldMy <= o.y + o.h) {
                                foundIndex = i;
                                break;
                            }
                        }
                        if (foundIndex !== -1) {
                            pushUndo();
                            customLevel.splice(foundIndex, 1);
                            selectedObjects = [];
                            editorMessage = "Deleted Object";
                            editorMessageTimer = 40;
                        } else {
                            editorMessage = "No object to delete";
                            editorMessageTimer = 30;
                        }
                    }
                    // PLACEMENT (all other tools except selection/drag or camera-only)
                    else if (editorTool !== 99 && editorTool !== 100) {
                        const exists = customLevel.some(o => o.x === gridX && o.y === gridY);
                        if(!exists) {
                            // Enforce max 3 coins when placing type 6
                            if (editorTool === 6) {
                                const coinCount = customLevel.filter(o => o && o.type === 6).length;
                                if (coinCount >= 3) {
                                    editorMessage = "Max 3 coins allowed";
                                    editorMessageTimer = 60;
                                } else {
                                    pushUndo();
                                    const newObj = { x: gridX, y: gridY, w: TILE_SIZE, h: TILE_SIZE, type: editorTool, active: true, rotation: currentPlacementRotation, fadeSpeed: 0.02, fadeProgress: 0 };
                                    customLevel.push(newObj);
                                }
                            } else {
                                // Save undo snapshot before adding
                                pushUndo();
                                // Default placement size
                                let placeW = TILE_SIZE;
                                let placeH = TILE_SIZE;
                                let placeY = gridY;

                                // Special handling for Slab (type 73): make it half-height and align to the tile grid bottom.
                                if (editorTool === 73) {
                                    placeH = Math.max(8, Math.round(TILE_SIZE / 2)); // half-tile slab
                                    // Align slab so its bottom sits on the tile row the user clicked
                                    placeY = gridY + (TILE_SIZE - placeH);
                                }

                                const newObj = {
                                    x: gridX,
                                    y: placeY,
                                    w: placeW,
                                    h: placeH,
                                    type: editorTool,
                                    active: true,
                                    rotation: currentPlacementRotation,
                                    fadeSpeed: 0.02,
                                    fadeProgress: 0
                                };

                                if (editorTool === 14) { newObj.triggerColor = "#FF0000"; newObj.targetType = "BG"; }

                                // Move trigger defaults
                                if (editorTool === 71) {
                                    // Move Trigger placement is available to all users now.
                                    newObj.groupId = 0;
                                    newObj.moveX = 0;
                                    newObj.moveY = 0;
                                    customLevel.push(newObj);
                                } else {
                                    customLevel.push(newObj);
                                }
                            }
                        }
                    }
                }
                isDragging = false;
            }
        }
    }
    
    // ... Pause / Dead / Skins same ...
    if ((gameState === 'playing' || gameState === 'dying') && isActionEnd) {
        // Checkpoint HUD removed; no action here.

        // NEW: allow toggling Practice Mode directly while playing by clicking the Practice button area.
        // This makes the Pause->Practice button usable without opening the pause menu; useful for quick toggles.
        try {
            if (PAUSE_BUTTONS && PAUSE_BUTTONS.practice && checkRectClick(mx, my, PAUSE_BUTTONS.practice.x, PAUSE_BUTTONS.practice.y, PAUSE_BUTTONS.practice.w, PAUSE_BUTTONS.practice.h)) {
                const was = practiceModeEnabled;
                practiceModeEnabled = !practiceModeEnabled;
                if (!practiceModeEnabled && was) {
                    // keep behavior consistent with pause-menu toggle: do not reset the run here
                    editorMessage = "Practice Mode disabled (will persist until level re-open)";
                    editorMessageTimer = 90;
                } else if (practiceModeEnabled) {
                    editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                    editorMessageTimer = 90;
                    // clear any existing checkpoint when enabling so users explicitly place one
                    practiceCheckpoint = null;
                    lastCheckpointAt = 0;
                }
                return;
            }
        } catch (e) {
            // fail silently and fall through to pause behavior if any error occurs
        }

        if (checkRectClick(mx, my, HUD_BUTTONS.pause.x, HUD_BUTTONS.pause.y, HUD_BUTTONS.pause.w, HUD_BUTTONS.pause.h)) {
            // remember where to return to (playing or dying)
            pausedReturnState = gameState;
            gameState = 'paused';
            pauseEditorMusic();
            return;
        }
    }

    if (gameState === 'paused' && isActionEnd) {
        const rBtn = PAUSE_BUTTONS.resume; if (checkRectClick(mx, my, rBtn.x, rBtn.y, rBtn.w, rBtn.h)) { 
            // restore the state we paused from if present
            const returnState = pausedReturnState || 'playing';
            gameState = returnState;
            // resume music only when returning to playing in a playtest
            if (isPlayTesting && gameState === 'playing') resumeEditorMusic();
            pausedReturnState = null;
            return; 
        }
        if (isEditable) { 
            const eBtn = PAUSE_BUTTONS.edit; 
            if (checkRectClick(mx, my, eBtn.x, eBtn.y, eBtn.w, eBtn.h)) { gameState = 'editor'; return; } 
        }
        const modsBtn = PAUSE_BUTTONS.mods;
        if (checkRectClick(mx, my, modsBtn.x, modsBtn.y, modsBtn.w, modsBtn.h)) { 
            // Only owner may open mod menu from pause UI (use centralized helper)
            if (!currentUser) { editorMessage = "Login required"; editorMessageTimer = 60; return; }
            if (!canOpenMods()) { editorMessage = "Mod menu: owner-only"; editorMessageTimer = 90; return; }
            isModMenuOpen = true; 
            return; 
        }

        // Practice Mode toggle: when enabling, remain in paused state but set practiceModeEnabled true;
        // when disabling mid-run, reset to level start per request.
        const practiceBtn = PAUSE_BUTTONS.practice;
        if (checkRectClick(mx, my, practiceBtn.x, practiceBtn.y, practiceBtn.w, practiceBtn.h)) {
            // Toggle practice mode
            const was = practiceModeEnabled;
            practiceModeEnabled = !practiceModeEnabled;
            if (!practiceModeEnabled && was) {
                // Do NOT auto-reset the run when disabling practice mid-level.
                // Keep practice enabled across retries; user must re-open the level to fully disable practice mode.
                editorMessage = "Practice Mode disabled (will persist until level re-open)";
                editorMessageTimer = 90;
                // do not call resetGame() here to preserve retry behavior
            } else if (practiceModeEnabled) {
                editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                editorMessageTimer = 90;
                // clear any existing checkpoint when enabling so users explicitly place one
                practiceCheckpoint = null;
            }
            return;
        }

        const mBtn = PAUSE_BUTTONS.menu;
        if (checkRectClick(mx, my, mBtn.x, mBtn.y, mBtn.w, mBtn.h)) {
            // Route to the specific level page/details for the level being played if available, otherwise fallback to menu.
            if (selectedLevelIndex === -2 && selectedOnlineLevel) {
                // online level -> open level details
                startTransition('level_details');
            } else if (typeof selectedLevelIndex === 'number' && selectedLevelIndex >= 0) {
                // main built-in level -> open level details
                startTransition('level_details');
            } else {
                startTransition('menu');
            }
            return;
        }
    }

    if ((gameState === 'dead' || gameState === 'won') && isActionEnd) {
        // Recreate the death menu button layout used by drawDeathMenu and test clicks explicitly.
        const vWidth = canvas.width / renderScale;
        const vHeight = canvas.height / renderScale;
        const w = 420, h = 240, x = (vWidth - w) / 2, y = (vHeight - h) / 2;
        const btnW = 140, btnH = 44;
        const bx = x + 30;
        const editBtn = DEATH_BUTTONS.edit;
        editBtn.x = bx; editBtn.y = y + 110; editBtn.w = btnW; editBtn.h = btnH;
        const retryX = bx + btnW + 20;
        const menuX = retryX + btnW + 20;
        // Edit (if editable)
        if (isEditable && checkRectClick(mx, my, editBtn.x, editBtn.y, editBtn.w, editBtn.h)) {
            gameState = 'editor'; return;
        }
        // Retry
        if (checkRectClick(mx, my, retryX, y + 110, btnW, btnH)) {
            resetGame();
            return;
        }
        // Menu
        const menuBtn = DEATH_BUTTONS.menu;
        menuBtn.x = menuX; menuBtn.y = y + 110; menuBtn.w = btnW; menuBtn.h = btnH;
        if (checkRectClick(mx, my, menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h)) {
            // If possible, open the specific level details page for the level you were playing; otherwise fallback to menu.
            if (selectedLevelIndex === -2 && selectedOnlineLevel) {
                startTransition('level_details');
            } else if (typeof selectedLevelIndex === 'number' && selectedLevelIndex >= 0) {
                startTransition('level_details');
            } else {
                startTransition('menu');
            }
            return;
        }
    }

    if (gameState === 'settings' && isActionEnd) {
        // Back button
        if (checkRectClick(mx, my, SETTINGS_BUTTONS.back.x, SETTINGS_BUTTONS.back.y, SETTINGS_BUTTONS.back.w, SETTINGS_BUTTONS.back.h)) { startTransition('menu'); return; }

        // Tab header hit areas (match drawSettingsMenu tabs)
        const vWidth = canvas.width / renderScale;
        const cx = vWidth / 2;
        const tabW = 120, tabH = 38;
        // Adjust the tabStartX to match the 4-tab layout used in drawSettingsMenu
        const tabStartX = cx - (tabW * 1.5) - 8;
        const tabY = 100;
        const tabDefs = [
            { id: 'VISUAL', x: tabStartX, y: tabY, w: tabW, h: tabH },
            { id: 'AUDIO', x: tabStartX + (tabW + 8), y: tabY, w: tabW, h: tabH },
            { id: 'GAMEPLAY', x: tabStartX + 2 * (tabW + 8), y: tabY, w: tabW, h: tabH },
            { id: 'OWNER', x: tabStartX + 3 * (tabW + 8), y: tabY, w: tabW, h: tabH }
        ];
        for (const t of tabDefs) {
            if (checkRectClick(mx, my, t.x, t.y, t.w, t.h)) {
                settingsTab = t.id;
                // small feedback and save (so the UI persists)
                saveSettings();
                return;
            }
        }

        // Delegate actual setting interactions to per-tab hit areas stored by the renderer.
        // ctx._settingsAreas will contain area definitions relevant to the active tab only.
        const areas = ctx._settingsAreas || [];
        for (const area of areas) {
            if (checkRectClick(mx, my, area.x, area.y, area.w, area.h)) {
                // area.id handlers are the same as before, but relevant only to the active tab.
                if (area.id === 'vsync') {
                    useVsync = !useVsync;
                    if (useVsync) targetFPS = 0;
                    else if (targetFPS === 0) targetFPS = 60;
                } else if (area.id === 'transitions') {
                    MODS.transitions = !MODS.transitions;
                } else if (area.id === 'fullscreen') {
                    if (!document.fullscreenElement) canvas.requestFullscreen().catch(() => {});
                    else document.exitFullscreen();
                } else if (area.id === 'multiplayer') {
                    MODS.multiplayer = !MODS.multiplayer;
                } else if (area.id === 'auto_restart') {
                    MODS.autoRestart = !MODS.autoRestart;
                } else if (area.id === 'cbf') {
                    clickBetweenFrames = !clickBetweenFrames;
                } else if (area.id === 'screenshake') {
                    // New: toggle screen shake
                    MODS.screenShake = !MODS.screenShake;
                } else if (area.id === 'unl_toggle') {
                    targetFPS = (targetFPS === 0) ? 60 : 0;
                } else if (area.id === 'fps_slider') {
                    const rel = (mx - area.x) / area.w;
                    const fpsMin = 15, fpsMax = 240;
                    const t = Math.max(0, Math.min(0.92, rel)) / 0.92;
                    targetFPS = Math.round(fpsMin + t * (fpsMax - fpsMin));
                    useVsync = false; // touching slider overrides vsync
                } else if (area.id === 'music_volume') {
                    let rel = (mx - area.x) / area.w;
                    rel = Math.max(0, Math.min(1, rel));
                    musicVolume = Number(rel.toFixed(2));
                    try { if (MENU_MUSIC) MENU_MUSIC.volume = musicVolume; } catch (e) {}
                    try { if (musicAudio) musicAudio.volume = musicVolume; } catch (e) {}
                } else if (area.id === 'sfx_volume') {
                    let rel = (mx - area.x) / area.w;
                    rel = Math.max(0, Math.min(1, rel));
                    sfxVolume = Number(rel.toFixed(2));
                    try { if (DEATH_SOUND) DEATH_SOUND.volume = sfxVolume; } catch (e) {}
                    try { if (LEVEL_COMPLETE_SOUND) LEVEL_COMPLETE_SOUND.volume = sfxVolume; } catch (e) {}
                } else if (area.id === 'particles') {
                    // toggle particle rendering
                    MODS.particles = !MODS.particles;
                } else if (area.id === 'event_mode') {
                    // cycle through event modes: none -> birthday -> christmas -> halloween -> easter -> none
                    try {
                        // include summer and thanksgiving in the cycle
                        const order = ['none','birthday','christmas','halloween','easter','summer','thanksgiving'];
                        const cur = (EVENT_MODES && EVENT_MODES.active) ? EVENT_MODES.active : 'none';
                        let idx = order.indexOf(cur);
                        if (idx === -1) idx = 0;
                        idx = (idx + 1) % order.length;
                        EVENT_MODES.active = order[idx];
                        saveEventSettings();
                        editorMessage = "Event: " + (EVENT_MODES.active === 'none' ? "None" : EVENT_MODES.active.charAt(0).toUpperCase()+EVENT_MODES.active.slice(1));
                        editorMessageTimer = 90;
                    } catch (e) {
                        console.warn('Failed to toggle event mode', e);
                    }
                } else if (area.id === 'edit_stats') {
                    // Allow logged-in moderators/owner or the owner-candidate (when agreed) to edit stats.
                    // Prompt sequentially for stars, orbs, coins; validate and persist locally.
                    (async () => {
                        try {
                            if (!currentUser) {
                                editorMessage = "Login to edit stats.";
                                editorMessageTimer = 90;
                                return;
                            }
                            // only the actual game creator or the agreed OWNER_CANDIDATE may edit global stats
                            const allowed = (currentUser.username === GAME_CREATOR) || (currentUser.username === OWNER_CANDIDATE && ownerAgreed);
                            if (!allowed) {
                                editorMessage = "Insufficient permissions to edit stats.";
                                editorMessageTimer = 90;
                                return;
                            }
                            const sStr = prompt("Set Stars (integer):", String(playerStats.stars || 0));
                            if (sStr === null) return;
                            const oStr = prompt("Set Orbs (integer):", String(playerStats.orbs || 0));
                            if (oStr === null) return;
                            const cStr = prompt("Set Coins (integer):", String(playerStats.coins || 0));
                            if (cStr === null) return;

                            const sVal = Math.max(0, parseInt(sStr) || 0);
                            const oVal = Math.max(0, parseInt(oStr) || 0);
                            const cVal = Math.max(0, parseInt(cStr) || 0);

                            playerStats.stars = sVal;
                            playerStats.orbs = oVal;
                            playerStats.coins = cVal;
                            saveStats();
                            editorMessage = "Stats updated";
                            editorMessageTimer = 90;
                        } catch (e) {
                            console.warn("Edit stats failed", e);
                            editorMessage = "Failed to update stats";
                            editorMessageTimer = 90;
                        }
                    })();
                } else if (area.id === 'event_selector') {
                    // Owner-only: open a prompt to pick the active global event mode explicitly
                    (async () => {
                        try {
                            if (!currentUser) { editorMessage = "Login to set event."; editorMessageTimer = 90; return; }
                            const requester = currentUser.username;
                            // Strict owner-only: only the actual game creator or the agreed OWNER_CANDIDATE may change the event selector.
                            const allowed = (requester === GAME_CREATOR) || (requester === OWNER_CANDIDATE && ownerAgreed);
                            if (!allowed) { editorMessage = "Owner-only action"; editorMessageTimer = 90; return; }

                            // expanded set to include summer
                            const order = ['none','birthday','valentines','christmas','halloween','easter','summer'];
                            const cur = (EVENT_MODES && EVENT_MODES.active) ? EVENT_MODES.active : 'none';
                            const choice = prompt("Select Event Mode: none, birthday, valentines, christmas, halloween, easter, summer", cur);
                            if (choice === null) return;
                            const normalized = String(choice || 'none').trim().toLowerCase();
                            if (!order.includes(normalized)) {
                                editorMessage = "Invalid event selected";
                                editorMessageTimer = 90;
                                return;
                            }
                            EVENT_MODES.active = normalized;
                            saveEventSettings();
                            editorMessage = "Event set: " + (EVENT_MODES.active === 'none' ? "None" : EVENT_MODES.active.charAt(0).toUpperCase() + EVENT_MODES.active.slice(1));
                            editorMessageTimer = 90;
                        } catch (e) {
                            console.warn("Event selector failed", e);
                            editorMessage = "Failed to set event";
                            editorMessageTimer = 90;
                        }
                    })();
                } else if (area.id === 'promote_user') {
                    // Promote a username to moderator via prompt; only allowed for the owner/creator (not regular moderators)
                    (async () => {
                        try {
                            if (!currentUser) {
                                editorMessage = "Login to promote users.";
                                editorMessageTimer = 90;
                                return;
                            }
                            const requester = currentUser.username;
                            const allowed = (requester === GAME_CREATOR) || (requester === OWNER_CANDIDATE && ownerAgreed);
                            if (!allowed) {
                                editorMessage = "Insufficient permissions to promote.";
                                editorMessageTimer = 90;
                                return;
                            }
                            const uname = prompt("Enter username to promote to moderator:");
                            if (!uname || !uname.trim()) {
                                editorMessage = "Promotion cancelled";
                                editorMessageTimer = 60;
                                return;
                            }
                            const username = uname.trim();
                            try {
                                const roleChoice = prompt("Promote as 'moderator' or 'elder' (type elder for elevated rights):", "moderator");
                                if (roleChoice === null) { editorMessage = "Promotion cancelled"; editorMessageTimer = 60; return; }
                                const role = (roleChoice.trim().toLowerCase() === 'elder') ? 'elder' : 'moderator';
                                await promoteUserToModerator(username, role);
                                editorMessage = username + " promoted to " + role;
                                editorMessageTimer = 90;
                            } catch (err) {
                                console.warn("Promote failed", err);
                                editorMessage = "Promote failed";
                                editorMessageTimer = 90;
                            }
                        } catch (e) {
                            console.warn("Promote flow failed", e);
                            editorMessage = "Promote failed";
                            editorMessageTimer = 90;
                        }
                    })();
                }
                saveSettings();
                return;
            }
        }
    }
    
    // enable wheel scrolling for skins menu
    if (gameState === 'skins' && e.type === 'wheel') {
        e.preventDefault();
        skinsScroll += e.deltaY;
        // compute content height for 10 items in a 2-row, 5-column grid (rows = Math.ceil(10/5))
        const gap = 100;
        const rows = Math.ceil(10 / 5);
        const contentH = rows * gap;
        const visibleH = (canvas.height / renderScale) - 240; // available region approx
        const maxScroll = Math.max(0, contentH - visibleH + 40);
        if (skinsScroll < 0) skinsScroll = 0;
        if (skinsScroll > maxScroll) skinsScroll = maxScroll;
        return;
    }

    if (gameState === 'skins' && isActionEnd) {
        if (checkRectClick(mx, my, SKIN_MENU_BUTTONS.back.x, SKIN_MENU_BUTTONS.back.y, SKIN_MENU_BUTTONS.back.w, SKIN_MENU_BUTTONS.back.h)) { startTransition('menu'); return; }
        const centerX = vWidth / 2;
        
        // Fixed Tab Click Coordinates to match drawSkinsMenu (6-tab layout)
        if (checkRectClick(mx, my, centerX - 330, 80, 100, 40)) { editingSkinMode = 'cube'; return; }
        if (checkRectClick(mx, my, centerX - 220, 80, 100, 40)) { editingSkinMode = 'ship'; return; }
        if (checkRectClick(mx, my, centerX - 110, 80, 100, 40)) { editingSkinMode = 'ball'; return; }
        if (checkRectClick(mx, my, centerX + 0,   80, 100, 40)) { editingSkinMode = 'ufo'; return; }
        if (checkRectClick(mx, my, centerX + 110, 80, 100, 40)) { editingSkinMode = 'wave'; return; }
        if (checkRectClick(mx, my, centerX + 220, 80, 100, 40)) { editingSkinMode = 'swing'; return; }
        
        const startX = (vWidth - 500) / 2 + 50; const startY = 160;
        for(let i=0; i<10; i++) {
            const row = Math.floor(i/5), col = i%5;
            const x = startX + col * 100, y = startY + row * 100;
            if (checkRectClick(mx, my, x - 40, y - 40, 80, 80)) {
                // Ensure the unlockedSkins map has an array for this category to avoid runtime errors
                if (!playerStats.unlockedSkins || typeof playerStats.unlockedSkins !== 'object') playerStats.unlockedSkins = {};
                if (!Array.isArray(playerStats.unlockedSkins[editingSkinMode])) playerStats.unlockedSkins[editingSkinMode] = [];

                const isUnlocked = (playerStats.unlockedSkins[editingSkinMode] || []).includes(i);
                if (isUnlocked) {
                    if (editingSkinMode === 'cube') playerSkin = i;
                    else if (editingSkinMode === 'wave') playerWaveSkin = i;
                    else if (editingSkinMode === 'ship') playerShipSkin = i;
                    else if (editingSkinMode === 'ball') playerBallSkin = i;
                    else if (editingSkinMode === 'ufo') playerUfoSkin = i;
                    else if (editingSkinMode === 'swing') playerSwingSkin = i;
                    // persist choice immediately
                    try { saveAppearance(); } catch (e) {}
                } else {
                    // Try to buy
                    if (playerStats.orbs >= SKIN_COST) {
                        playerStats.orbs -= SKIN_COST;
                        // ensure array exists then add the unlocked skin
                        if (!Array.isArray(playerStats.unlockedSkins[editingSkinMode])) playerStats.unlockedSkins[editingSkinMode] = [];
                        playerStats.unlockedSkins[editingSkinMode].push(i);
                        saveStats();
                        // persist newly unlocked + selection
                        if (editingSkinMode === 'cube') playerSkin = i;
                        else if (editingSkinMode === 'wave') playerWaveSkin = i;
                        else if (editingSkinMode === 'ship') playerShipSkin = i;
                        else if (editingSkinMode === 'ball') playerBallSkin = i;
                        else if (editingSkinMode === 'ufo') playerUfoSkin = i;
                        else if (editingSkinMode === 'swing') playerSwingSkin = i;
                        try { saveAppearance(); } catch (e) {}
                    } else {
                        // Not enough money: give user feedback
                        editorMessage = "Not enough orbs to buy skin";
                        editorMessageTimer = 90;
                    }
                }
            }
        }
        
        // Color slider click handling: check if click inside slider area previously stored during draw
        const slider = (typeof ctx._skinColorSlider !== 'undefined') ? ctx._skinColorSlider : null;
        if (slider && checkRectClick(mx, my, slider.x, slider.y, slider.w, slider.h)) {
            const localX = mx - slider.x;
            const t = Math.max(0, Math.min(1, localX / slider.w));
            // interpolate between palette stops
            const total = AVAILABLE_COLORS.length - 1;
            const idx = Math.floor(t * total);
            const localT = (t * total) - idx;
            const a = hexToRgb(AVAILABLE_COLORS[idx]);
            const b = hexToRgb(AVAILABLE_COLORS[Math.min(idx + 1, total)]);
            const lerp = (v1, v2, u) => Math.round(v1 + (v2 - v1) * u);
            playerColor = rgbToHex(lerp(a.r, b.r, localT), lerp(a.g, b.g, localT), lerp(a.b, b.b, localT));
            // persist color immediately
            try { saveAppearance(); } catch (e) {}
            return;
        }

        // Death effect selection hit tests (match layout in drawSkinsMenu)
        const deathBoxW = 220, deathBoxH = 70;
        const deathStartX = vWidth/2 - deathBoxW - 10;
        const deathStartY = 450;
        for (let i=0;i<deathEffects.length;i++) {
            const bx = (i === 0) ? deathStartX : (vWidth/2 + 10);
            const by = deathStartY;
            if (checkRectClick(mx, my, bx, by, deathBoxW, deathBoxH)) {
                const d = deathEffects[i];
                // Check unlocked status
                const unlockedList = playerStats.unlockedSkins.death || [];
                const unlocked = (d.cost === 0) || unlockedList.includes(d.id);
                if (unlocked) {
                    selectedDeathEffect = d.id;
                    localStorage.setItem('gd_selected_death_effect', selectedDeathEffect);
                    editorMessage = `Selected ${d.label}`;
                    editorMessageTimer = 60;
                } else {
                    // attempt purchase
                    if (playerStats.orbs >= d.cost) {
                        playerStats.orbs -= d.cost;
                        // ensure array exists
                        if (!playerStats.unlockedSkins.death) playerStats.unlockedSkins.death = [];
                        playerStats.unlockedSkins.death.push(d.id);
                        saveStats();
                        selectedDeathEffect = d.id;
                        localStorage.setItem('gd_selected_death_effect', selectedDeathEffect);
                        editorMessage = `Purchased & Selected ${d.label}`;
                        editorMessageTimer = 90;
                    } else {
                        editorMessage = `Need ${d.cost} orbs to buy`;
                        editorMessageTimer = 90;
                    }
                }
                return;
            }
        }

        // fallback: old discrete boxes logic (kept for safety if slider not initialized)
        const cStartX = (vWidth - (6 * 60)) / 2; const cStartY = 400;
        for(let i=0; i<AVAILABLE_COLORS.length; i++) {
            const col = i % 6, row = Math.floor(i / 6);
            const x = cStartX + col * 60, y = cStartY + row * 50;
            if (checkRectClick(mx, my, x, y, 40, 40)) playerColor = AVAILABLE_COLORS[i];
        }
    }

    if (e.type === 'keydown' || isActionStart) {
        // Allow pressing space/arrow/up to continue when dead/won without triggering a jump
        if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && (gameState === 'dead' || gameState === 'won')) {
            // Restart the run without producing a jump input
            resetGame();
            return;
        }

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') e.preventDefault();
        if (e.code === 'KeyH' && e.type === 'keydown') { showHitboxes = !showHitboxes; MODS.showHitboxes = showHitboxes; }
        // Keyboard quick restart 'R'
        if (e.type === 'keydown' && e.code === 'KeyR' && (gameState === 'dead' || gameState === 'won')) {
            resetGame();
            return;
        }

        // Practice checkpoint placement (desktop): press Z to set checkpoint while Practice Mode enabled.
        // Accept either physical code or character key so "z" works across keyboards/browsers.
        if (e.type === 'keydown' && (e.code === 'KeyZ' || e.key === 'z' || e.key === 'Z')) {
            const now = Date.now();

            // If currently paused but we previously came from playing (pausedReturnState === 'playing'),
            // allow placing a checkpoint so enabling Practice Mode from the pause menu feels immediate.
            const allowedWhilePaused = (gameState === 'paused' && practiceModeEnabled && pausedReturnState === 'playing');

            // placing checkpoints while playing OR allowed while paused
            if ((gameState === 'playing' || allowedWhilePaused) && practiceModeEnabled) {
                placePracticeCheckpoint();
                return;
            }

            // If paused and Z pressed as a convenience toggle for Practice Mode, keep the pause menu state stable.
            // (Previously this could unexpectedly close the menu; now we only toggle Practice Mode and do NOT reset the run here.)
            if (gameState === 'paused') {
                // Toggle practice mode without implicitly unpausing the game.
                const was = practiceModeEnabled;
                practiceModeEnabled = !practiceModeEnabled;
                if (!practiceModeEnabled && was) {
                    // Do NOT auto-reset the run when disabling practice mid-level.
                    editorMessage = "Practice Mode disabled (will persist until level re-open)";
                    editorMessageTimer = 90;
                    // no resetGame() here
                } else if (practiceModeEnabled) {
                    editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                    editorMessageTimer = 90;
                    // clear any existing checkpoint when enabling so users explicitly place one
                    practiceCheckpoint = null;
                    lastCheckpointAt = 0;
                }
                return;
            }
        }

        // Platformer directional keys handling (desktop): A / D and ArrowLeft / ArrowRight
        if (e.type === 'keydown') {
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') leftPressed = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') rightPressed = true;
        }

        // Quick 'U' hotkey: when owner drag or object moving is active, pressing U will cancel drag mode or disable selected objects.
        if (e.type === 'keydown' && e.code === 'KeyU') {
            try {
                // Cancel owner menu drag mode
                if (menuDragActive) {
                    menuDragActive = false;
                    menuDraggingButton = null;
                    editorMessage = "Owner drag canceled";
                    editorMessageTimer = 60;
                }
                // Cancel global menu drag toggle if active
                if (window._menuDragMode) {
                    window._menuDragMode = false;
                    editorMessage = "Drag mode: OFF";
                    editorMessageTimer = 60;
                }
                // If moving editor objects, turn them off (set active = false) and stop moving
                if (isMovingObject && Array.isArray(selectedObjects) && selectedObjects.length > 0) {
                    try { pushUndo(); } catch (e) {}
                    for (const so of selectedObjects) {
                        try { if (so && typeof so === 'object') so.active = false; } catch (e) {}
                    }
                    selectedObjects = [];
                    isMovingObject = false;
                    editorMessage = "Selected object(s) disabled";
                    editorMessageTimer = 90;
                }
            } catch (e) {
                // silent fallback
            }
            return;
        }
        // also respect keyup to clear directional flags below in keyup handler

        // Remove checkpoint with X key when practice mode is enabled — now removes last checkpoint only.
        if (e.type === 'keydown' && (e.code === 'KeyX' || e.key === 'x' || e.key === 'X')) {
            if (practiceModeEnabled && practiceCheckpoints && practiceCheckpoints.length > 0) {
                // pop last checkpoint
                practiceCheckpoints.pop();
                const remaining = practiceCheckpoints.length;
                editorMessage = remaining > 0 ? `Removed last checkpoint (${remaining} left)` : "All checkpoints removed";
                editorMessageTimer = 80;
                return;
            }
        }

    if (gameState === 'playing' && isActionStart) {
        // Prevent jumping if we are touching the pause button area
        if (checkRectClick(mx, my, HUD_BUTTONS.pause.x, HUD_BUTTONS.pause.y, HUD_BUTTONS.pause.w, HUD_BUTTONS.pause.h)) {
            return;
        }
    }

    if (gameState === 'playing' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || (isActionStart && e.type !== 'keydown'))) { 
        jumpPressed = true; 
        jumpHeld = true; 
        // Only enable the generic "press-in-air" buffer when the input was made while the player was already airborne
        // in the previous physics step (prevents enabling when the player just jumped off a block).
        // Use prevOnGround set at the start of the physics step to determine prior grounded state.
        if (!player.onGround && !player.prevOnGround) player.bufferEnabled = true;
        // CBF: Record the exact timestamp of the click/tap
        inputQueue.push(performance.now());
    }
    }
    
    if (e.type === 'keyup' || e.type === 'mouseup' || e.type === 'touchend') {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.type !== 'keyup') { jumpHeld = false; }
        // clear platformer directional flags on keyup
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') leftPressed = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') rightPressed = false;
    }
}
['keydown','keyup','mousedown','mouseup','touchstart','touchend','pointerdown','pointerup','mousemove','pointermove','touchmove','wheel'].forEach(evt => window.addEventListener(evt, handleInput, {passive: false}));

// Periodic stats sync loop
setInterval(() => {
    if (currentUser) syncStatsToDatabase();
}, 20000);

// Quick-retry hotkey: pressing "R" restarts the level if you're dead or have won.
window.addEventListener('keydown', (e) => {
    try {
        if (e && e.code === 'KeyR' && (gameState === 'dead' || gameState === 'won')) {
            // prevent default to avoid accidental browser behavior
            e.preventDefault();
            resetGame();
        }
    } catch (err) {
        // ignore errors to avoid breaking input flow
    }
});



function checkCollision(rect1, rect2) {
    return (rect1.x < rect2.x + rect2.w && rect1.x + rect1.w > rect2.x && rect1.y < rect2.y + rect2.h && rect1.y + rect1.h > rect2.y);
}
function getKillbox() {
    // Define a slightly inset fatal hitbox to avoid corner-glitch deaths.
    // Reduce the killbox scale and inset its edges a few pixels so touching a block's corner is not falsely lethal.
    const BASE_SCALE = 0.42;
    const modeScale = (platformerMode ? (BASE_SCALE / 1.5) : BASE_SCALE);
    // compute nominal size
    const kw = player.w * modeScale;
    const kh = player.h * modeScale;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;

    // inset in pixels to avoid corner-touch false positives (small safe margin)
    const INSET_PX = Math.max(2, Math.round(Math.min(4, Math.min(kw, kh) * 0.06)));

    return {
        x: Math.round(cx - kw / 2) + INSET_PX,
        y: Math.round(cy - kh / 2) + INSET_PX,
        w: Math.max(1, Math.round(kw) - INSET_PX * 2),
        h: Math.max(1, Math.round(kh) - INSET_PX * 2)
    };
}

/* New: return a killbox aligned to the player's rendered/interpolated position when available.
   This uses the same taller base scale as getKillbox so render and physics checks match visually. */
function getRenderKillbox() {
    const px = (typeof player.renderX === 'number') ? player.renderX : player.x;
    const py = (typeof player.renderY === 'number') ? player.renderY : player.y;
    const BASE_SCALE = 0.42;
    const modeScale = (platformerMode ? (BASE_SCALE / 1.5) : BASE_SCALE);
    const kw = player.w * modeScale;
    const kh = player.h * modeScale;
    const cx = px + player.w / 2;
    const cy = py + player.h / 2;

    // Match the runtime killbox insetting so render hitbox aligns with physics checks visually.
    const INSET_PX = Math.max(2, Math.round(Math.min(4, Math.min(kw, kh) * 0.06)));

    return {
        x: Math.round(cx - kw / 2) + INSET_PX,
        y: Math.round(cy - kh / 2) + INSET_PX,
        w: Math.max(1, Math.round(kw) - INSET_PX * 2),
        h: Math.max(1, Math.round(kh) - INSET_PX * 2)
    };
}

/**
 * Computes rotated slope properties at a given world X coordinate.
 * Accounts for type (31/32) and 90-degree increment rotations.
 */
function getSlopeData(obj, worldX) {
    let tx = (worldX - obj.x) / obj.w;
    const localTx = Math.max(0, Math.min(1, tx));
    const rot = (obj.rotation || 0) % 360;
    
    // Base hypotenuse vertices (p1, p2) and the right-angle corner (pc) in 0..1 space
    let p1, p2, pc;
    if (obj.type === 31) { // Standard Up / (BL, TR, BR)
        p1 = {x: 0, y: 1}; p2 = {x: 1, y: 0}; pc = {x: 1, y: 1};
    } else { // Standard Down \ (TL, BR, BL)
        p1 = {x: 0, y: 0}; p2 = {x: 1, y: 1}; pc = {x: 0, y: 1};
    }

    const rotate = (p) => {
        if (rot === 90) return {x: 1 - p.y, y: p.x};
        if (rot === 180) return {x: 1 - p.x, y: 1 - p.y};
        if (rot === 270) return {x: p.y, y: 1 - p.x};
        return p;
    };

    const rp1 = rotate(p1), rp2 = rotate(p2), rpc = rotate(pc);
    
    const dx = rp2.x - rp1.x;
    const dy = rp2.y - rp1.y;
    let localY = rp1.y;
    if (Math.abs(dx) > 0.001) {
        localY = rp1.y + (localTx - rp1.x) * dy / dx;
    } else {
        // Vertical or nearly vertical edge fallback
        localY = Math.min(rp1.y, rp2.y);
    }

    return {
        y: obj.y + localY * obj.h,
        isCeiling: rpc.y < localY,
        grad: (Math.abs(dx) > 0.001) ? (dy / dx) : 0,
        angle: Math.atan2(dy, dx),
        active: localTx >= Math.min(rp1.x, rp2.x) && localTx <= Math.max(rp1.x, rp2.x)
    };
}

/**
 * Compute a small "behind the slope" rectangular killbox for slope objects (types 31,32).
 * This returns a rectangle centered near the right-angle corner of the slope so a player's small killbox
 * touching the backside registers as fatal. The rectangle is expressed in world coordinates.
 */
function getSlopeBackHitbox(obj) {
    if (!obj || (obj.type !== 31 && obj.type !== 32)) return { x: obj.x, y: obj.y, w: 0, h: 0 };

    const rot = (obj.rotation || 0) % 360;

    // Base right-angle corner for slope types in 0..1 local space
    let pc;
    if (obj.type === 31) pc = { x: 1, y: 1 }; // slope-up: right-angle at bottom-right
    else pc = { x: 0, y: 1 }; // slope-down: right-angle at bottom-left

    // rotate corner to match object's rotation
    const rotate = (p) => {
        if (rot === 90) return { x: 1 - p.y, y: p.x };
        if (rot === 180) return { x: 1 - p.x, y: 1 - p.y };
        if (rot === 270) return { x: p.y, y: 1 - p.x };
        return p;
    };
    const rpc = rotate(pc);

    // center point in world coords (near the right angle corner)
    const cx = obj.x + rpc.x * obj.w;
    const cy = obj.y + rpc.y * obj.h;

    // create a modest rectangle size relative to tile so it sits "behind" the slope
    const bw = Math.max(8, Math.round(obj.w * 0.45));
    const bh = Math.max(8, Math.round(obj.h * 0.45));

    // position the box so it extends inward from the right-angle corner (push it slightly toward the quadrant center)
    const pushX = (rpc.x === 0) ? (bw * 0.25) : (rpc.x === 1 ? -bw * 0.25 : 0);
    const pushY = (rpc.y === 0) ? (bh * 0.25) : (rpc.y === 1 ? -bh * 0.25 : 0);

    return {
        x: Math.round(cx - bw / 2 + pushX),
        y: Math.round(cy - bh / 2 + pushY),
        w: Math.round(bw),
        h: Math.round(bh)
    };
}

function updatePlayer(dt) {
    if (gameState !== 'playing') return;
    
    // Platformer mode: player controls left/right movement manually (A/D or Arrow keys).
    // This short-circuits the auto-forward behavior used by classic GD flow and uses same gravity/jump logic.
    if (platformerMode) {
        // Horizontal control applies to all gamemodes in platformer mode
        const horizDir = (rightPressed && !leftPressed) ? 1 : ((leftPressed && !rightPressed) ? -1 : 0);
        const horizSpeed = getSpeed(); // reuse base speed magnitude
        player.vx = horizDir * horizSpeed;
        player.x += player.vx * dt; // integrate horizontal movement

        // Mode-specific vertical behavior while in platformer mode
        if (player.mode === 'cube') {
            const g = player.gravityInverted ? -getGravity() : getGravity();
            player.vy += g * dt;
            if (player.vy > 15) player.vy = 15;
            if (player.vy < -15) player.vy = -15;
            player.y += player.vy * dt;
            player.onGround = false;
            checkCollisionsY();
            checkCollisionsX();
            if (jumpPressed) {
                if (player.onGround) {
                    // In platformer mode, give the cube a slightly stronger jump to make platforming feel snappier.
                    // Apply only when platformerMode is active and player is in cube gamemode.
                    const platformerJumpMultiplier = platformerMode ? 1.15 : 1.0;
                    const force = getJumpForce() * platformerJumpMultiplier;
                    player.vy = player.gravityInverted ? -force : force;
                    player.onGround = false;
                    player.trailFadeTimer = 0;
                    player.trailFadeActive = true;
                    player.trailAlpha = 0;
                }
                jumpPressed = false;
            }
        }
        else if (player.mode === 'wave') {
            // Wave: up toggles vertical direction like normal wave input (while holding influences motion)
            player.x += getSpeed() * dt; checkCollisionsX();
            if (player.gravityInverted) player.vy = jumpHeld ? getWaveSpeed() : -getWaveSpeed();
            else player.vy = jumpHeld ? -getWaveSpeed() : getWaveSpeed();
            player.y += player.vy * dt;
            checkCollisionsY();
            const targetAngle = (player.vy > 0) ? 0.785 : -0.785;
            player.angle += (targetAngle - player.angle) * 0.45 * dt;
            // clear the press flag (we already use jumpHeld for continuous control)
            jumpPressed = false;
        }
        else if (player.mode === 'ship') {
            // Ship: horizontal manual movement, jump (up) acts as thrust while held
            player.x += player.vx * dt; checkCollisionsX();
            const gravityFactor = player.gravityInverted ? -1 : 1;
            const currentGravity = (jumpHeld ? getShipGravity() * 0.45 : getShipGravity()) * gravityFactor;
            const currentThrust = jumpHeld ? (getShipThrust() * 1.05 * gravityFactor) : 0;
            player.vy += (currentGravity + currentThrust) * dt;
            player.vy *= Math.pow(0.982, dt);
            const shipCap = 10.5;
            if (player.vy > shipCap) player.vy = shipCap;
            if (player.vy < -shipCap) player.vy = -shipCap;
            player.y += player.vy * dt;
            checkCollisionsY();
            let targetAngle = player.onSlope ? player.slopeAngle : (player.vy * 0.11);
            if (player.gravityInverted && !player.onSlope) targetAngle = -targetAngle;
            player.angle += (targetAngle - player.angle) * 0.14 * dt;
            createShipFireParticles(player.x, player.y + player.h/2);
            // consume single press events
            jumpPressed = false;
        }
        else if (player.mode === 'ball') {
            // Ball: allow horizontal movement, support buffered jumps/flips with press
            const g = player.gravityInverted ? -getBallGravity() : getBallGravity();
            player.vy += g * dt;
            if (player.vy > 10) player.vy = 10; if (player.vy < -10) player.vy = -10;
            player.x += player.vx * dt; checkCollisionsX();

            if (!player.onGround && jumpPressed && jumpHeld) {
                player.bufferedJump = true;
            }

            player.y += player.vy * dt; player.onGround = false; checkCollisionsY();

            if (player.onGround && player.bufferedJump && jumpHeld) {
                player.gravityInverted = !player.gravityInverted;
                const jumpImpulse = 4.2 * (MODS.lowGravity ? 0.7 : 1.0);
                player.vy = player.gravityInverted ? -jumpImpulse : jumpImpulse;
                player.onGround = false;
                player.bufferedJump = false;
                jumpPressed = false;
            } else {
                if (player.onGround && player.bufferedJump && !jumpHeld) {
                    player.bufferedJump = false;
                }
                if (player.onGround && jumpPressed) {
                    player.gravityInverted = !player.gravityInverted;
                    const jumpImpulse = 4.2 * (MODS.lowGravity ? 0.7 : 1.0);
                    player.vy = player.gravityInverted ? -jumpImpulse : jumpImpulse;
                    player.onGround = false;
                    player.bufferEnabled = false;
                    player.bufferedJump = false;
                    jumpPressed = false;
                }
            }
            const rotSpeed = 0.15 * MODS.speed; player.angle += (player.gravityInverted ? -rotSpeed : rotSpeed) * dt;
        }
        else if (player.mode === 'ufo') {
            // UFO: horizontal player control, jump gives a one-off upward impulse (respecting inverted gravity)
            const g = player.gravityInverted ? -getUfoGravity() : getUfoGravity();
            player.vy += g * dt;
            if (player.vy > 12) player.vy = 12; if (player.vy < -12) player.vy = -12;
            player.x += player.vx * dt; checkCollisionsX();
            if (jumpPressed) {
                player.vy = player.gravityInverted ? getUfoJump() : -getUfoJump();
                player.bufferEnabled = false;
                player.bufferedJump = false;
                jumpPressed = false;
            }
            player.y += player.vy * dt;
            checkCollisionsY();
            let targetAngle = player.onSlope ? player.slopeAngle : (player.vy * 0.05);
            if (player.gravityInverted && !player.onSlope) targetAngle = -targetAngle;
            player.angle += (targetAngle - player.angle) * 0.1 * dt;
        }
        else if (player.mode === 'swing') {
            // Swingcopter: allow left/right and allow a flip on jump press
            const g = player.gravityInverted ? -getBallGravity() * 0.9 : getBallGravity() * 0.9;
            player.vy += g * dt;
            player.vy *= Math.pow(0.978, dt);
            if (player.vy > 11.5) player.vy = 11.5; if (player.vy < -11.5) player.vy = -11.5;
            player.x += player.vx * dt; checkCollisionsX();

            if (jumpPressed) {
                player.gravityInverted = !player.gravityInverted;
                player.bufferEnabled = false;
                player.bufferedJump = false;
                jumpPressed = false;
            }

            player.y += player.vy * dt;
            checkCollisionsY();
            let targetAngle = player.onSlope ? player.slopeAngle : (player.vy * 0.06);
            player.angle += (targetAngle - player.angle) * 0.12 * dt;
            createSwingFireParticles(player.x, player.y + player.h / 2);
        } else {
            // Fallback: treat as cube if unknown mode
            const g = player.gravityInverted ? -getGravity() : getGravity();
            player.vy += g * dt;
            if (player.vy > 15) player.vy = 15;
            if (player.vy < -15) player.vy = -15;
            player.y += player.vy * dt;
            player.onGround = false;
            checkCollisionsY();
            checkCollisionsX();
            if (jumpPressed && player.onGround) {
                const force = getJumpForce();
                player.vy = player.gravityInverted ? -force : force;
                player.onGround = false;
            }
            jumpPressed = false;
        }

        // Ensure triggers (orbs, pads, portals, speed portals, etc.) are processed in platformer mode as well
        try { checkTriggers(); } catch (e) { /* ignore trigger errors to keep gameplay running */ }

        // Auto-complete check for platformer runs: allow finishing by passing the same threshold as classic runs
        try {
            if (gameState === 'playing') {
                // Determine the furthest object X in the current level (consider only solid/placed objects)
                if (currentLevel && currentLevel.length > 0) {
                    let maxX = -Infinity;
                    for (const o of currentLevel) {
                        if (typeof o.x === 'number') {
                            const right = o.x + (o.w || TILE_SIZE);
                            if (right > maxX) maxX = right;
                        }
                    }
                    if (maxX !== -Infinity) {
                        const threshold = maxX + (TILE_SIZE * 4);
                        // Use player's center X to determine passing the threshold
                        const playerCenterX = player.x + player.w / 2;
                        if (!endlessModeActive && playerCenterX > threshold) {
                            levelComplete();
                        }
                    }
                }
            }
        } catch (e) {
            // ignore auto-complete errors to avoid breaking platformer physics
        }

        return;
    }

    let currentProgress = 0;
    // Track current progress for online levels
    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
        let maxX = 0;
        for (const o of currentLevel) {
            const right = (o.x || 0) + (o.w || TILE_SIZE);
            if (right > maxX) maxX = right;
        }
        const endX = Math.max(1, maxX + (TILE_SIZE * 4));
        currentProgress = Math.max(0, Math.min(1, player.x / endX));
        updateLevelProgress(selectedOnlineLevel.id, currentProgress);
    } else if (selectedLevelIndex >= 0) {
        let maxX = 0;
        for (const o of currentLevel) {
            const right = (o.x || 0) + (o.w || TILE_SIZE);
            if (right > maxX) maxX = right;
        }
        const endX = Math.max(1, maxX + (TILE_SIZE * 4));
        currentProgress = Math.max(0, Math.min(1, player.x / endX));
        updateMainLevelProgress(selectedLevelIndex, currentProgress);
    }

    // BROADCAST PRESENCE
    if (frameCount % 2 === 0 && currentUser) {
        let myLevelId = "none";
        if (isPlayTesting) myLevelId = "playtest_" + currentUser.username;
        else if (selectedLevelIndex === -2 && selectedOnlineLevel) myLevelId = "online_" + selectedOnlineLevel.id;
        else if (selectedLevelIndex >= 0) myLevelId = "main_" + selectedLevelIndex;

        room.updatePresence({
            x: player.x,
            y: player.y,
            w: player.w,
            h: player.h,
            angle: player.angle,
            mode: player.mode,
            skinId: playerSkin,
            shipSkin: playerShipSkin,
            ballSkin: playerBallSkin,
            ufoSkin: playerUfoSkin,
            waveSkin: playerWaveSkin,
            swingSkin: playerSwingSkin,
            color: playerColor,
            gravityInverted: player.gravityInverted,
            levelId: myLevelId,
            progress: currentProgress
        });
    }
    player.onSlope = false; 
    if (player.mode === 'cube') {
        const g = player.gravityInverted ? -getGravity() : getGravity();
        player.vy += g * dt;
        // enforce terminal velocities (cap fall/raise speeds)
        if (player.vy > 15) player.vy = 15;
        if (player.vy < -15) player.vy = -15;
        player.x += getSpeed() * dt; checkCollisionsX();
        player.y += player.vy * dt; player.onGround = false; checkCollisionsY();
        
        // Cube rotation logic: rotate when airborne or moving vertically
        if (player.onGround && Math.abs(player.vy) < 0.1) {
            const target = player.onSlope ? player.slopeAngle : Math.round(player.angle / (Math.PI / 2)) * (Math.PI / 2);
            player.angle += (target - player.angle) * 0.35 * dt;
        } else {
            // Rotate cube clockwise visually; when gravity is inverted, we rotate counter-clockwise 
            // so the tumble direction matches the horizontal "forward" motion relative to the ceiling.
            let rSpeed = getRotationSpeed() * 1.6;
            if (player.gravityInverted) rSpeed = -rSpeed;
            player.angle += rSpeed * dt;
        }
        // (trail recording moved to unified trail logic after movement modes)
    } 
    else if (player.mode === 'wave') {
        player.x += getSpeed() * dt; checkCollisionsX();

        // compute vertical velocity respecting inverted gravity
        if (player.gravityInverted) player.vy = jumpHeld ? getWaveSpeed() : -getWaveSpeed();
        else player.vy = jumpHeld ? -getWaveSpeed() : getWaveSpeed();

        // integrate vertical position
        player.y += player.vy * dt;

        // collision resolution
        checkCollisionsY();

        // Wave Tilt: Fixed 45-degree angle pointing up or down based on movement direction.
        // Direct tilt adjustment with a fast response for standard Wave feel.
        const targetAngle = (player.vy > 0) ? 0.785 : -0.785;
        player.angle += (targetAngle - player.angle) * 0.45 * dt;
    } 
    else if (player.mode === 'ship') {
        player.x += getSpeed() * dt; checkCollisionsX();
        
        // GD Ship Physics: Different gravity constants and thrust values
        const gravityFactor = player.gravityInverted ? -1 : 1;
        
        // When holding thrust, ship gravity is effectively lower in the "gravity" direction
        const currentGravity = (jumpHeld ? getShipGravity() * 0.45 : getShipGravity()) * gravityFactor;
        const currentThrust = jumpHeld ? (getShipThrust() * 1.05 * gravityFactor) : 0;
        
        // Combine forces
        player.vy += (currentGravity + currentThrust) * dt;

        // Vertical air resistance / Damping - critical for the weighted "feel" of GD ship
        // Tweaked for "perfection": 0.985 damping is more floaty and controlled like GD 2.1
        player.vy *= Math.pow(0.982, dt);

        // Ship specific terminal velocity
        const shipCap = 10.5;
        if(player.vy > shipCap) player.vy = shipCap; 
        if(player.vy < -shipCap) player.vy = -shipCap;
        
        player.y += player.vy * dt;
        checkCollisionsY();

        // Update angle based on vertical movement speed - more responsive tilt
        let targetAngle = player.onSlope ? player.slopeAngle : (player.vy * 0.11); 
        if (player.gravityInverted && !player.onSlope) targetAngle = -targetAngle; 
        player.angle += (targetAngle - player.angle) * 0.14 * dt; 
        
        createShipFireParticles(player.x, player.y + player.h/2);
    }
    else if (player.mode === 'ball') {
        const g = player.gravityInverted ? -getBallGravity() : getBallGravity();
        player.vy += g * dt;
        if (player.vy > 10) player.vy = 10; if (player.vy < -10) player.vy = -10;
        player.x += getSpeed() * dt; checkCollisionsX();

        // If player pressed while mid-air in ball mode, set buffered flag so it triggers upon landing
        // Only buffer when the touch/press is currently held so releasing mid-air won't create a lasting buffer.
        if (!player.onGround && jumpPressed && jumpHeld) {
            player.bufferedJump = true;
        }

        player.y += player.vy * dt; player.onGround = false; checkCollisionsY(); 

        // If we land and there was a buffered jump, only perform the inversion if the touch is still held.
        // If the buffered jump exists but the touch was released before landing, clear the buffer.
        if (player.onGround && player.bufferedJump && jumpHeld) {
            player.gravityInverted = !player.gravityInverted;
            const jumpImpulse = 4.2 * (MODS.lowGravity ? 0.7 : 1.0);
            player.vy = player.gravityInverted ? -jumpImpulse : jumpImpulse;
            player.onGround = false;
            player.bufferedJump = false;
            jumpPressed = false;
        } else {
            // If we landed but the buffered jump was present and the finger is no longer held, clear it.
            if (player.onGround && player.bufferedJump && !jumpHeld) {
                player.bufferedJump = false;
            }
            if (player.onGround && jumpPressed) {
                // Normal immediate press-on-ground behavior
                player.gravityInverted = !player.gravityInverted;
                const jumpImpulse = 4.2 * (MODS.lowGravity ? 0.7 : 1.0);
                player.vy = player.gravityInverted ? -jumpImpulse : jumpImpulse; 
                player.onGround = false;
                // disable any buffered input when the player jumps
                player.bufferEnabled = false;
                player.bufferedJump = false;
                jumpPressed = false;
            }
        }

        const rotSpeed = 0.15 * MODS.speed; player.angle += (player.gravityInverted ? -rotSpeed : rotSpeed) * dt;
    }
    else if (player.mode === 'ufo') {
        const g = player.gravityInverted ? -getUfoGravity() : getUfoGravity();
        player.vy += g * dt;
        if(player.vy > 12) player.vy = 12; if(player.vy < -12) player.vy = -12;
        player.x += getSpeed() * dt; checkCollisionsX();
        if (jumpPressed) {
            // Ensure UFO thrust respects inverted gravity: when upside-down, jump should move in the reversed screen direction.
            player.vy = player.gravityInverted ? getUfoJump() : -getUfoJump();
            // disable any buffered input when the player triggers a jump
            player.bufferEnabled = false;
            player.bufferedJump = false;
            jumpPressed = false;
        }
        player.y += player.vy * dt;
        checkCollisionsY();
        let targetAngle = player.onSlope ? player.slopeAngle : (player.vy * 0.05); 
        if (player.gravityInverted && !player.onSlope) targetAngle = -targetAngle; 
        player.angle += (targetAngle - player.angle) * 0.1 * dt;
    }
    else if (player.mode === 'swing') {
        // Swingcopter: Ball mechanics (gravity flip on click) but can flip mid-air.
        // It has slightly heavier gravity and stronger air damping for GD-feel control.
        const g = player.gravityInverted ? -getBallGravity() * 0.9 : getBallGravity() * 0.9;
        player.vy += g * dt;
        player.vy *= Math.pow(0.978, dt); // Air resistance/damping

        if(player.vy > 11.5) player.vy = 11.5; if(player.vy < -11.5) player.vy = -11.5;
        player.x += getSpeed() * dt; checkCollisionsX();

        if (jumpPressed) {
            player.gravityInverted = !player.gravityInverted;
            // disable any buffered input when the player flips/jumps in swing mode
            player.bufferEnabled = false;
            player.bufferedJump = false;
            jumpPressed = false;
        }

        player.y += player.vy * dt;
        checkCollisionsY();

        // Swing orientation and animation - reduced tilt intensity and removed orientation flip
        // Tilt should respond to vertical velocity so it tilts up when moving up and down when descending.
        let targetAngle = player.onSlope ? player.slopeAngle : (player.vy * 0.06); // slightly stronger response
        player.angle += (targetAngle - player.angle) * 0.12 * dt;

        // Emit a small continuous flame/thrust behind the swing for visual feedback
        createSwingFireParticles(player.x, player.y + player.h / 2);
    }

    // Trails: separate storage for cube/wave so wave has its own visual style while other modes keep cube trail behavior.
    if (!player.trail) player.trail = [];
    if (!player.waveTrail) player.waveTrail = [];

    // Update per-jump fade timer for cube trail: while airborne we build the fade curve, and when we land we continue the same fade-out timer
    if (player.trailFadeActive) {
        player.trailFadeTimer += dt;
        if (player.trailFadeTimer > player.trailFadeDuration) player.trailFadeTimer = player.trailFadeDuration;
        const progress = Math.max(0, Math.min(1, player.trailFadeTimer / player.trailFadeDuration));
        player.trailAlpha = Math.sin(progress * Math.PI);

        // If we've completed the fade cycle (landed and fade finished), clear cube trail and reset flags
        if (player.onGround && player.trailFadeTimer >= player.trailFadeDuration) {
            player.trailFadeActive = false;
            player.trailFadeTimer = 0;
            player.trailAlpha = 0;
            player.trail = [];
        }
    } else {
        if (player.onGround) {
            player.trailFadeTimer = 0;
            player.trailAlpha = 0;
        }
    }

    // Record trail points: cube uses player.trail, wave uses player.waveTrail (separate densities)
    // Wave should keep leaving a trail even when touching blocks or the floor, so record wave points unconditionally.
    if (player.mode === 'wave') {
        // sparser, smoother points for wave visuals
        // each point carries a 'life' value so the wave trail can fade out over time instead
        player.waveTrail.push({ x: player.x + player.w/2, y: player.y + player.h/2, life: 1.0 });
        const maxWaveTrail = 80; // reduced history to save memory/CPU while keeping smooth fades
        if (player.waveTrail.length > maxWaveTrail) player.waveTrail.shift();
    } else if (!player.onGround) {
        // default (cube/others) trail behavior - only while airborne
        player.trail.push({ x: player.x + player.w/2, y: player.y + player.h/2, life: 1.0 });
        const maxTrail = 60; // shorter trail to reduce per-frame draw workload
        if (player.trail.length > maxTrail) player.trail.shift();
    }
    // Slowly decay waveTrail points so the visual fades instead of disappearing instantly.
    // dt is in "frames at 60fps" units; use a small per-frame decay so trail lingers smoothly.
    if (player.waveTrail && player.waveTrail.length > 0) {
        for (let i = player.waveTrail.length - 1; i >= 0; i--) {
            const pt = player.waveTrail[i];
            // Per-frame life decay; adjust multiplier to taste (smaller = longer fade).
            pt.life -= 0.025 * dt;
            // Clamp life and remove fully faded points
            if (pt.life <= 0) player.waveTrail.splice(i, 1);
        }
    }
    // When grounded we no longer immediately wipe trails; cube fade logic will clear player.trail, waveTrail now fades by life.

    if (isPlayTesting && frameCount % 2 === 0) editorTrail.push({ x: player.x + player.w / 2, y: player.y + player.h / 2 });

    // Disable the generic "press-in-air" buffer immediately when the player is grounded
    if (player.onGround) {
        player.bufferEnabled = false;
    }

    // Anti-cheat: prevent ship from flying arbitrarily high above the camera (common exploit)
    try {
        if (player.mode === 'ship') {
            // clamp to a reasonable ceiling relative to the camera to prevent skipping segments by flying off-screen
            const ceilingOffset = 160; // pixels above camera top allowed
            const cameraTop = camera.y;
            if (typeof cameraTop === 'number' && player.y < cameraTop - ceilingOffset) {
                // push the ship back toward the camera and damp upward velocity
                player.y = cameraTop - ceilingOffset;
                if (player.vy < 0) player.vy = 0;
                // small penalty: reduce speed multiplier so abusing speed portals is harder
                if (player.speedMultiplier && player.speedMultiplier > 1.0) {
                    player.speedMultiplier = Math.max(1.0, player.speedMultiplier * 0.75);
                }
            }
        }
    } catch (e) {
        // fail silently to avoid breaking physics
    }

    checkTriggers();
    const vHeight = canvas.height / renderScale; if (player.y > vHeight + 200 || player.y < -200) die();

    // Auto-complete: if player passes 4 tiles beyond the last placed object in the level, mark level complete
    if (gameState === 'playing') {
        // Determine the furthest object X in the current level (consider only solid/placed objects)
        if (currentLevel && currentLevel.length > 0) {
            let maxX = -Infinity;
            for (const o of currentLevel) {
                if (typeof o.x === 'number') {
                    // use object's right edge as its effective end
                    const right = o.x + (o.w || TILE_SIZE);
                    if (right > maxX) maxX = right;
                }
            }
            if (maxX !== -Infinity) {
                const threshold = maxX + (TILE_SIZE * 4);
                // Use player's center X to determine passing the threshold
                const playerCenterX = player.x + player.w / 2;
                if (!endlessModeActive && playerCenterX > threshold) {
                    levelComplete();
                }
            }
        }
    }
}

function checkCollisionsX() {
    const killbox = getKillbox();
    const fullHitbox = { x: player.x, y: player.y, w: player.w, h: player.h };
    const NON_COLLIDABLE_TYPES = new Set([60, 61, 62, 71, 72]); // added 71/72 (move/toggle) as non-collidable

    // EARLY FATALITY PASS: In Classic mode, any overlap of the small killbox with a solid block should instantly kill.
    if (!platformerMode) {
        try {
            const solidTypes = new Set([1,33,34,35,73]);
            for (const obj of currentLevel) {
                if (!obj) continue;
                // Special-case slab (type 73): if the player's full body overlaps the slab (side/head contact),
                // treat it as an immediate fatal hit to avoid getting stuck in place.
                try {
                    if (obj.type === 73 && checkCollision(fullHitbox, obj)) {
                        die();
                        return;
                    }
                } catch (e) {
                    // ignore individual check errors and continue
                }

                if (solidTypes.has(obj.type) || obj.type === 74 || (obj.type >= 63 && obj.type <= 70)) {
                    if (checkCollision(killbox, obj)) {
                        die();
                        return;
                    }
                }
                // explicit hazard shapes also kill on contact with killbox
                if (obj.type === 2) { const hb = { x: obj.x+14, y: obj.y+10, w: obj.w-28, h: obj.h-20 }; if (checkCollision(killbox, hb)) { die(); return; } }
                if (obj.type === 28) { const hb = { x: obj.x+8, y: obj.y-obj.h*0.2, w: obj.w-16, h: obj.h*1.2 }; if (checkCollision(killbox, hb)) { die(); return; } }
                if (obj.type === 29) { const hbL = { x: obj.x, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; const hbR = { x: obj.x + obj.w*0.5, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; if (checkCollision(killbox, hbL) || checkCollision(killbox, hbR)) { die(); return; } }
                if (obj.type === 7) { const hb = { x: obj.x+12, y: obj.y+25, w: obj.w-24, h: obj.h-25 }; if (checkCollision(killbox, hb)) { die(); return; } }
                if (obj.type === 30) { const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2, r = Math.max(obj.w, obj.h) * 0.45; const sawHB = { x: cx - r, y: cy - r, w: r*2, h: r*2 }; if (checkCollision(killbox, sawHB)) { die(); return; } }
                if (obj.type === 31 || obj.type === 32) {
                    const backHB = getSlopeBackHitbox(obj);
                    if (backHB && backHB.w > 0 && checkCollision(killbox, backHB)) { die(); return; }
                }
            }
        } catch (e) {
            // proceed to normal resolution if anything goes wrong here
        }
    }

    // First, resolve horizontal collisions against solid blocks to prevent slipping through walls,
    // but do NOT treat them as lethal on side contact (platformer mode keeps sides non-lethal).
    for (const obj of currentLevel) {
        if ((obj.type >= 40 && obj.type <= 54) || NON_COLLIDABLE_TYPES.has(obj.type)) continue;

        // Handle solid block collision resolution (non-lethal resolution step)
        if ((obj.type === 1 || obj.type === 33 || obj.type === 34 || obj.type === 35 || obj.type === 73 || (obj.type >= 63 && obj.type <= 73))) {
            // If player's full body intersects a block horizontally, push the player out horizontally
            if (checkCollision(fullHitbox, obj)) {
                // Determine penetration on X axis and resolve by moving player to the nearest non-overlapping side.
                const overlapLeft = (player.x + player.w) - obj.x; // how far player's right penetrates into block from left side
                const overlapRight = (obj.x + obj.w) - player.x;  // how far player's left penetrates into block from right side

                // Choose the smallest displacement to resolve collision
                if (overlapLeft > 0 && overlapRight > 0) {
                    if (overlapLeft < overlapRight) {
                        // push player left (collided from the right)
                        player.x -= overlapLeft + 0.5;
                    } else {
                        // push player right (collided from the left)
                        player.x += overlapRight + 0.5;
                    }
                    // zero horizontal velocity so player doesn't repeatedly re-penetrate
                    if (Math.abs(player.vx) < 60) player.vx = 0;

                    // In platformer mode side/head contacts are non-lethal; in classic mode touching the killbox on the side/head is fatal.
                    try {
                        if (checkCollision(killbox, obj)) {
                            if (!platformerMode) {
                                die();
                                // continue to next object after lethal hit
                                continue;
                            } else {
                                // platformer: treat as non-lethal collision - already resolved via positional push above
                                continue;
                            }
                        }
                    } catch (e) {
                        // If killbox check fails for any reason, default to non-lethal behavior to avoid crashing.
                        continue;
                    }

                    // default continue after resolution
                    continue;
                }
            }
        }

        // Slope & special lethal checks remain unchanged (slopes/backside and saws still lethal)
        else if (obj.type === 31 || obj.type === 32) {
            // New: check a dedicated "behind slope" rectangular killbox first so the player's small red hitbox can be killed by touching the slope's back
            const backHB = getSlopeBackHitbox(obj);
            if (backHB && backHB.w > 0 && checkCollision(killbox, backHB)) {
                die();
                continue;
            }

            if (checkCollision(killbox, obj)) {
                const kbCenterX = killbox.x + killbox.w / 2;
                const data = getSlopeData(obj, kbCenterX);
                if (data.active) {
                    // Check if killbox center has penetrated too deep into the solid part of the rotated slope
                    if (!data.isCeiling) {
                        // Floor slope fatality
                        if (!player.gravityInverted) {
                            if (killbox.y + killbox.h > data.y + 8) die();
                        } else {
                            // even if floor, if player is inverted they are below it
                            if (killbox.y < data.y - 8) die();
                        }
                    } else {
                        // Ceiling slope fatality
                        if (!player.gravityInverted) {
                            if (killbox.y < data.y - 8) die();
                        } else {
                            if (killbox.y + killbox.h > data.y + 8) die();
                        }
                    }
                }
            }
        }
        else if (obj.type === 2) { const hb = { x: obj.x+14, y: obj.y+10, w: obj.w-28, h: obj.h-20 }; if (checkCollision(killbox, hb)) die(); }
        else if (obj.type === 28) { const hb = { x: obj.x+8, y: obj.y-obj.h*0.2, w: obj.w-16, h: obj.h*1.2 }; if (checkCollision(killbox, hb)) die(); }
        else if (obj.type === 29) { const hbL = { x: obj.x, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; const hbR = { x: obj.x + obj.w*0.5, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; if (checkCollision(killbox, hbL) || checkCollision(killbox, hbR)) die(); }
        else if (obj.type === 7) { const hb = { x: obj.x+12, y: obj.y+25, w: obj.w-24, h: obj.h-25 }; if (checkCollision(killbox, hb)) die(); }
        else if (obj.type === 30) {
            // Saw: use a slightly smaller circular kill area centered on the saw
            const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2, r = Math.max(obj.w, obj.h) * 0.45;
            const sawHB = { x: cx - r, y: cy - r, w: r*2, h: r*2 };
            if (checkCollision(killbox, sawHB)) die();
        }
    }

    // SECONDARY PASS: Robust minimal-overlap resolution (axis-min push) to catch any remaining penetrations
    // This prevents the player from clipping through blocks in edge cases (high speed, corner cases) without killing.
    //
    // NEW FATAL-OVERLAP CHECK:
    // In CLASSIC mode (platformerMode === false) we want any remaining overlap with solid blocks to be lethal.
    // Perform a final strict overlap test here before attempting minimal separation so side/head contacts
    // cannot be silently resolved and evade death detection.
    try {
        // Collect solid blocks once for reuse (include slab & white collision block 73/74)
        const solids = currentLevel.filter(o => o && (o.type === 1 || o.type === 33 || o.type === 34 || o.type === 35 || o.type === 73 || o.type === 74 || (o.type >= 63 && o.type <= 70)));

        // If we're in CLASSIC mode, any intersection between the player's killbox/full hitbox and a solid should kill immediately.
        if (!platformerMode) {
            try {
                const kb = getKillbox();
                for (const obj of solids) {
                    if (!obj) continue;
                    try {
                        if (checkCollision(kb, obj)) { die(); return; }
                    } catch (e) {}
                    // also check full body overlap as a safety (some corner cases may not intersect the small killbox due to rounding)
                    try {
                        if (checkCollision(fullHitbox, obj)) { die(); return; }
                    } catch (e) {}
                }
            } catch (e) {
                // If killbox computation fails, fall back to continuing to robust resolution below rather than blocking play.
            }
        }

        for (const obj of solids) {
            if (!obj) continue;
            if (!checkCollision(fullHitbox, obj)) continue;

            // compute minimal translation to separate rectangles
            const leftOverlap = (fullHitbox.x + fullHitbox.w) - obj.x;
            const rightOverlap = (obj.x + obj.w) - fullHitbox.x;
            const topOverlap = (fullHitbox.y + fullHitbox.h) - obj.y;
            const bottomOverlap = (obj.y + obj.h) - fullHitbox.y;

            // only positive overlaps imply real intersection
            const overlaps = [
                { axis: 'x', amt: leftOverlap },
                { axis: 'x', amt: rightOverlap },
                { axis: 'y', amt: topOverlap },
                { axis: 'y', amt: bottomOverlap }
            ].filter(o => typeof o.amt === 'number' && o.amt > 0);

            if (overlaps.length === 0) continue;

            // find smallest overlap magnitude and resolve along that axis/direction
            overlaps.sort((a,b) => a.amt - b.amt);
            const resolved = overlaps[0];
            if (resolved.axis === 'x') {
                // if leftOverlap is smallest, push player left; if rightOverlap smallest, push player right
                if (resolved.amt === leftOverlap) {
                    player.x -= (leftOverlap + 0.5);
                } else {
                    player.x += (rightOverlap + 0.5);
                }
                if (Math.abs(player.vx) < 60) player.vx = 0;
            } else {
                // vertical resolution: push up/down out of block (use small buffer)
                if (resolved.amt === topOverlap) {
                    player.y -= (topOverlap + 0.5);
                    // landing correction: if we resolved downward onto top surface, treat as grounded
                    player.onGround = true;
                    player.vy = 0;
                } else {
                    player.y += (bottomOverlap + 0.5);
                    player.vy = 0;
                }
            }
            // update fullHitbox to reflect changes for subsequent checks
            fullHitbox.x = player.x;
            fullHitbox.y = player.y;
            fullHitbox.w = player.w;
            fullHitbox.h = player.h;
        }
    } catch (e) {
        // avoid breaking the game if unexpected geometry errors occur
        console.warn("Overlap resolution failed:", e);
    }

    // FINAL LETHAL CHECK: ensure any remaining overlap between the player's killbox and solid blocks kills the player in Classic mode.
    try {
        if (!platformerMode) {
            // include slab type 73 here so touching a slab side/head will be treated as lethal in Classic
            const solids = currentLevel.filter(o => o && (o.type === 1 || o.type === 33 || o.type === 34 || o.type === 35 || o.type === 73 || (o.type >= 63 && o.type <= 70)));
            for (const obj of solids) {
                if (!obj) continue;
                try {
                    if (checkCollision(getKillbox(), obj)) {
                        die();
                        return;
                    }
                } catch (e) {
                    // ignore individual check errors and continue checking others
                }
            }
        }
    } catch (e) {
        // silent - do not break physics on final safety check
    }

    // NEW: Extra unconditional spike/saw/slope-back pass to ensure spikes and saws always kill reliably.
    try {
        const kb = getKillbox();
        for (const obj of currentLevel) {
            if (!obj) continue;
            if (obj.type === 2) {
                const hb = { x: obj.x+14, y: obj.y+10, w: obj.w-28, h: obj.h-20 };
                if (checkCollision(kb, hb)) { die(); return; }
            }
            if (obj.type === 7) {
                const hb = { x: obj.x+12, y: obj.y+25, w: obj.w-24, h: obj.h-25 };
                if (checkCollision(kb, hb)) { die(); return; }
            }
            if (obj.type === 28) {
                const hb = { x: obj.x+8, y: obj.y-obj.h*0.2, w: obj.w-16, h: obj.h*1.2 };
                if (checkCollision(kb, hb)) { die(); return; }
            }
            if (obj.type === 29) {
                const hbL = { x: obj.x, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 };
                const hbR = { x: obj.x + obj.w*0.5, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 };
                if (checkCollision(kb, hbL) || checkCollision(kb, hbR)) { die(); return; }
            }
            if (obj.type === 30) {
                const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2, r = Math.max(obj.w, obj.h) * 0.45;
                const sawHB = { x: cx - r, y: cy - r, w: r*2, h: r*2 };
                if (checkCollision(kb, sawHB)) { die(); return; }
            }
            if (obj.type === 31 || obj.type === 32) {
                const backHB = getSlopeBackHitbox(obj);
                if (backHB && backHB.w > 0 && checkCollision(kb, backHB)) { die(); return; }
            }
        }
    } catch (e) {
        // don't let this extra safety check break the physics loop
    }
}
function checkCollisionsY() {
    const fullHitbox = { x: player.x, y: player.y, w: player.w, h: player.h };
    const killbox = getKillbox();

    // EARLY FATALITY PASS: In Classic mode, if the killbox overlaps a block vertically (head/touch), kill immediately.
    if (!platformerMode) {
        try {
            const solids = currentLevel.filter(o => o && (o.type === 1 || o.type === 33 || o.type === 34 || o.type === 35 || (o.type >= 63 && o.type <= 70)));
            for (const obj of solids) {
                if (!obj) continue;
                if (checkCollision(killbox, obj)) {
                    die();
                    return;
                }
            }
            // Also check hazards that have custom hit regions
            for (const obj of currentLevel) {
                if (!obj) continue;
                if (obj.type === 2) { const hb = { x: obj.x+14, y: obj.y+10, w: obj.w-28, h: obj.h-20 }; if (checkCollision(killbox, hb)) { die(); return; } }
                if (obj.type === 28) { const hb = { x: obj.x+8, y: obj.y-obj.h*0.2, w: obj.w-16, h: obj.h*1.2 }; if (checkCollision(killbox, hb)) { die(); return; } }
                if (obj.type === 29) { const hbL = { x: obj.x, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; const hbR = { x: obj.x + obj.w*0.5, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; if (checkCollision(killbox, hbL) || checkCollision(killbox, hbR)) { die(); return; } }
                if (obj.type === 7) { const hb = { x: obj.x+12, y: obj.y+25, w: obj.w-24, h: obj.h-25 }; if (checkCollision(killbox, hb)) { die(); return; } }
                if (obj.type === 30) { const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2, r = Math.max(obj.w, obj.h) * 0.45; const sawHB = { x: cx - r, y: cy - r, w: r*2, h: r*2 }; if (checkCollision(killbox, sawHB)) { die(); return; } }
                if (obj.type === 31 || obj.type === 32) {
                    const backHB = getSlopeBackHitbox(obj);
                    if (backHB && backHB.w > 0 && checkCollision(killbox, backHB)) { die(); return; }
                }
            }
        } catch (e) {
            // fall through to normal resolution if anything fails
        }
    }

    for (const obj of currentLevel) {
        // Decorations are visual only (40..54) and also skip our new decorative-only types 60/61
        if (obj.type >= 40 && obj.type <= 54) continue;
        if (obj.type === 60 || obj.type === 61 || obj.type === 71 || obj.type === 72) continue;

        if (obj.type === 31 || obj.type === 32) {
            // Back-of-slope killbox: if the player's small red hitbox touches this region, kill immediately
            const backHB = getSlopeBackHitbox(obj);
            try {
                if (backHB && backHB.w > 0 && checkCollision(getKillbox(), backHB)) {
                    die();
                    continue;
                }
            } catch (e) {
                // ignore hitbox errors and continue to normal slope resolution
            }

            if (checkCollision(fullHitbox, obj)) {
                const testX = [player.x, player.x + player.w / 2, player.x + player.w];
                let maxPen = -Infinity;
                let targetY = 0;
                let isCeiling = false;
                let grad = 0;
                let angle = 0;

                for (let px of testX) {
                    const data = getSlopeData(obj, px);
                    if (data.active) {
                        let pen = 0;
                        if (!data.isCeiling) {
                            pen = !player.gravityInverted ? (player.y + player.h - data.y) : (data.y - player.y);
                        } else {
                            pen = !player.gravityInverted ? (data.y - player.y) : (player.y + player.h - data.y);
                        }
                        if (pen > maxPen) {
                            maxPen = pen; targetY = data.y; isCeiling = data.isCeiling; grad = data.grad; angle = data.angle;
                        }
                    }
                }

                const SNAP_TOL = -4.0;
                if (maxPen >= SNAP_TOL) {
                    if (!isCeiling) {
                        if (!player.gravityInverted) {
                            player.y = targetY - player.h; player.vy = getSpeed() * grad;
                        } else {
                            player.y = targetY; player.vy = getSpeed() * -grad;
                        }
                    } else {
                        if (!player.gravityInverted) {
                            player.y = targetY; player.vy = getSpeed() * -grad;
                        } else {
                            player.y = targetY - player.h; player.vy = getSpeed() * grad;
                        }
                    }
                    player.onGround = true;
                    player.bufferEnabled = false;
                    player.onSlope = true;
                    player.slopeAngle = angle;
                    if (player.mode !== 'ball' && player.mode !== 'ufo' && jumpHeld) playerJump();
                }
            }
        }

        if (obj.type === 1 || obj.type === 33 || obj.type === 34 || obj.type === 35 || obj.type === 73 || obj.type === 74 || (obj.type >= 63 && obj.type <= 73)) { 
            if (checkCollision(fullHitbox, obj)) {
                let resolved = false;
                if (!player.gravityInverted) {
                    if (player.vy > 0 && player.y + player.h <= obj.y + player.vy + 30) {
                        player.y = obj.y - player.h; player.vy = 0; player.onGround = true; resolved = true;
                        if (player.mode !== 'ball' && player.mode !== 'ufo' && jumpHeld) playerJump(); 
                    }
                    else if ((player.mode === 'ship' || player.mode === 'ufo') && player.vy < 0 && player.y >= obj.y + obj.h + player.vy - 30) {
                        player.y = obj.y + obj.h; player.vy = 0; resolved = true;
                    }
                } else {
                    if (player.vy < 0 && player.y >= obj.y + obj.h + player.vy - 30) {
                         player.y = obj.y + obj.h; player.vy = 0; player.onGround = true; resolved = true;
                         if (player.mode !== 'ball' && player.mode !== 'ufo' && jumpHeld) playerJump(); 
                    }
                    // Inverted Gravity: Ship/UFO slide on top (Floor/Ceiling relative to player)
                    else if ((player.mode === 'ship' || player.mode === 'ufo') && player.vy > 0 && player.y + player.h <= obj.y + player.vy + 30) {
                        player.y = obj.y - player.h; player.vy = 0; resolved = true;
                    }
                }
                if (!resolved) {
                    // In platformer mode, touching the sides or head of solid blocks should not be lethal.
                    // Only allow fatal collisions here for non-block hazard objects.
                    const isSolidBlock = (obj.type === 1 || obj.type === 33 || obj.type === 34 || obj.type === 35 || (obj.type >= 63 && obj.type <= 70));
                    if (checkCollision(killbox, obj)) {
                        if (!(platformerMode && isSolidBlock)) {
                            die();
                        } else {
                            // in platformer, treat as non-lethal collision: resolve minimal push so player doesn't get stuck
                            if (player.x + player.w > obj.x && player.x < obj.x + obj.w) {
                                // nudge player slightly away vertically to avoid repeated re-collisions
                                if (!player.gravityInverted) player.y = obj.y - player.h - 0.5;
                                else player.y = obj.y + obj.h + 0.5;
                                player.vy = 0;
                                player.onGround = true;
                            }
                        }
                    }
                }
            }
        }
    }
    if (player.y + player.h >= GROUND_Y) {
         if (player.mode === 'wave') { player.y = GROUND_Y - player.h; } 
         else {
             if (!player.gravityInverted || ((player.mode === 'ship' || player.mode === 'ufo') && player.vy > 0)) {
                  player.y = GROUND_Y - player.h; player.vy = 0; player.onGround = true; player.bufferEnabled = false;
                  if (player.mode !== 'ball' && player.mode !== 'ufo' && jumpHeld) playerJump();
             }
         }
    }
    for (const obj of currentLevel) {
        if (obj.type >= 40 && obj.type <= 54) continue;

        if (obj.type === 31 || obj.type === 32) {
            if (checkCollision(killbox, obj)) {
                const kbCenterX = killbox.x + killbox.w / 2;
                const data = getSlopeData(obj, kbCenterX);
                if (data.active) {
                    if (!data.isCeiling) {
                        if (!player.gravityInverted && killbox.y + killbox.h > data.y + 8) die();
                        else if (player.gravityInverted && killbox.y < data.y - 8) die();
                    } else {
                        if (!player.gravityInverted && killbox.y < data.y - 8) die();
                        else if (player.gravityInverted && killbox.y + killbox.h > data.y + 8) die();
                    }
                }
            }
        }

        if (obj.type === 2) { const hb = { x: obj.x+14, y: obj.y+10, w: obj.w-28, h: obj.h-20 }; if (checkCollision(killbox, hb)) die(); }
        else if (obj.type === 28) { const hb = { x: obj.x+8, y: obj.y-obj.h*0.2, w: obj.w-16, h: obj.h*1.2 }; if (checkCollision(killbox, hb)) die(); }
        else if (obj.type === 29) { const hbL = { x: obj.x, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; const hbR = { x: obj.x + obj.w*0.5, y: obj.y + obj.h*0.25, w: obj.w*0.5, h: obj.h*0.75 }; if (checkCollision(killbox, hbL) || checkCollision(killbox, hbR)) die(); }
        else if (obj.type === 7) { const hb = { x: obj.x+12, y: obj.y+25, w: obj.w-24, h: obj.h-25 }; if (checkCollision(killbox, hb)) die(); }
        else if (obj.type === 30) {
            // Saw vertical checks too: circular kill area
            const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2, r = Math.max(obj.w, obj.h) * 0.45;
            const sawHB = { x: cx - r, y: cy - r, w: r*2, h: r*2 };
            if (checkCollision(killbox, sawHB)) die();
        }
    }
}
function checkTriggers() {
    const hitbox = { x: player.x, y: player.y, w: player.w, h: player.h };
    for (const obj of currentLevel) {
        // Skip decoration objects: visual only, never active for triggers
        if (obj.type >= 40 && obj.type <= 54) continue;

        if (!obj.active) continue;
        if ([3, 15, 16, 17, 18, 19].includes(obj.type)) { 
            const exp = 1.4; const sz = obj.w * exp; const off = (sz - obj.w) / 2;
            const hb = { x: obj.x - off, y: obj.y - off, w: sz, h: sz };
            // allow activation either by immediate jump input or by the new bufferEnabled flag
            // Only trigger if orb hasn't been used this run
            if (checkCollision(hitbox, hb) && !obj._used && (jumpPressed || (player.bufferEnabled && !player.onGround))) {
                let col = COLORS.orb;
                const f = getJumpForce();
                if (obj.type === 3) { // Yellow - Medium Jump
                    player.vy = player.gravityInverted ? -f * 1.25 : f * 1.25; 
                } else if (obj.type === 15) { // Purple - Smaller Jump
                    player.vy = player.gravityInverted ? -f * 0.85 : f * 0.85; 
                    col = COLORS.orbPurple;
                } else if (obj.type === 16) { // Red - Massive Jump
                    player.vy = player.gravityInverted ? -f * 1.7 : f * 1.7; 
                    col = COLORS.orbRed;
                } else if (obj.type === 17) { // Green - gentle flip that preserves momentum (smooth blend)
                    const wasVy = player.vy;
                    player.gravityInverted = !player.gravityInverted;
                    const impulse = f * 0.45;
                    const blend = 0.35;
                    const impart = player.gravityInverted ? impulse : -impulse;
                    player.vy = wasVy * (1 - blend) + impart * blend;
                    col = COLORS.orbGreen;
                } else if (obj.type === 18) { // Blue - Instant Flip + Weak Nudge
                    player.gravityInverted = !player.gravityInverted;
                    player.vy = player.gravityInverted ? f * 0.45 : -f * 0.45;
                    col = COLORS.orbBlue;
                } else if (obj.type === 19) { // Black - High Speed Slam
                    const slam = 24;
                    player.vy = player.gravityInverted ? -slam : slam;
                    col = COLORS.orbBlack;
                }
                // Mark orb as used so it cannot be triggered again this run but remains visible
                // In PLATFORMER mode we want orbs to be reusable unlimited times, so only set the _used flag when not in platformerMode.
                if (!platformerMode) obj._used = true;
                // consume buffer if it was used so it doesn't immediately re-trigger other orbs
                player.bufferEnabled = false;
                createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, col); 
                jumpPressed = false; 
            }
        } 
        else if (obj.type === 4) {
            // Gravity portal standardized hitbox (3x1 blocks)
            const visH = TILE_SIZE * 3;
            const visW = TILE_SIZE;
            const centerX = obj.x + obj.w / 2;
            const centerY = obj.y + obj.h / 2;
            const portalHB = { x: centerX - visW/2, y: centerY - visH/2, w: visW, h: visH };
            
            if (checkCollision(hitbox, portalHB)) {
                // Only apply gravity toggle once per run: mark portal as triggered so it can't be reused
                if (!obj._lastEntered && !obj._wasTriggered) {
                    player.gravityInverted = !player.gravityInverted;
                    player.vy = 0;
                    // In platformer mode portals should be reusable, so only mark as permanently triggered when NOT in platformerMode.
                    if (!platformerMode) obj._wasTriggered = true;
                }
                // Still mark "inside" so we only attempt to trigger on enter
                obj._lastEntered = true;
            } else {
                obj._lastEntered = false;
            }
        }
        else if (obj.type === 5) { const hb = { x: obj.x+5, y: obj.y+30, w: obj.w-10, h: 10 }; if(checkCollision(hitbox, hb)) { const f=getJumpForce(); player.vy = player.gravityInverted ? f*-1.6 : f*1.6; createOrbParticles(obj.x+obj.w/2, obj.y+obj.h/2, COLORS.pad); } }
        // Move Trigger activation: fires when the player's center crosses an invisible vertical line at the trigger midpoint.
        // Make the activation line infinite (no vertical limits) and only trigger when the player's center crosses the midpoint (side change),
        // preventing activation from merely touching the trigger area.
        else if (obj.type === 71) {
            const playerCenterX = player.x + player.w / 2;

            // invisible activation line placed at trigger midpoint (infinite vertical span)
            const midX = obj.x + (obj.w / 2);

            // determine which side of the midpoint the player is currently on (-1 = left, 1 = right)
            const sideNow = (playerCenterX < midX) ? -1 : 1;
            // previous side (persisted on trigger object)
            const prevSide = (typeof obj._lastSide !== 'undefined') ? obj._lastSide : null;

            // Activation occurs only when player has just crossed the midpoint (side changed).
            // No vertical checks: the line extends infinitely, and only a crossing (change of side) triggers movement.
            if (prevSide !== null && sideNow !== prevSide) {
                // Only trigger once per cross unless platformer mode allows reuse
                if (!obj._wasTriggered || platformerMode) {
                    const gid = (typeof obj.groupId === 'number') ? obj.groupId : 0;
                    const dx = Number(obj.moveX) || 0;
                    const dy = Number(obj.moveY) || 0;

                    // Apply movement only to the runtime currentLevel targets, storing original positions if not already saved.
                    // Do NOT modify customLevel so editor content remains unchanged after playtesting.
                    for (let i = 0; i < currentLevel.length; i++) {
                        const target = currentLevel[i];
                        if (!target) continue;
                        if (target === obj) continue;
                        if (Number(target.groupId) === gid) {
                            if (typeof target._movedOriginalX === 'undefined') {
                                target._movedOriginalX = target.x || 0;
                                target._movedOriginalY = target.y || 0;
                            }
                            target.x = (target.x || 0) + dx;
                            target.y = (target.y || 0) + dy;
                        }
                    }

                    // mark as triggered unless platformer mode allows reuse
                    if (!platformerMode) obj._wasTriggered = true;
                }
            }

            // update last side so next crossing can be detected; we persist lastSide even if this frame didn't trigger
            obj._lastSide = sideNow;
            // _lastEntered is not used for infinite-line activation; clear any previous flag
            obj._lastEntered = false;
        }
        // Toggle Trigger (type 72): toggles active state of objects matching groupId when player enters it
        else if (obj.type === 72) {
            const hb = { x: obj.x, y: obj.y, w: obj.w, h: obj.h };
            if (checkCollision(hitbox, hb)) {
                if (!obj._lastEntered) {
                    const gid = (typeof obj.groupId === 'number') ? obj.groupId : 0;
                    for (const target of currentLevel) {
                        if (target && Number(target.groupId) === gid) {
                            target.active = !target.active;
                        }
                    }
                    for (const target of customLevel) {
                        if (target && Number(target.groupId) === gid) {
                            target.active = !target.active;
                        }
                    }
                    // mark triggered if single-use or non-platformer; otherwise allow reuse in platformer
                    if (!platformerMode || obj.toggleOnce) obj._wasTriggered = true;
                    // simple feedback
                    createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.colorTrigger);
                }
                obj._lastEntered = true;
            } else {
                obj._lastEntered = false;
            }
        }
        else if (obj.type === 6 && checkCollision(hitbox, obj)) {
            // coin pickup
            obj.active = false;
            coinsCollected++;
            createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.coin);

            // Persist this coin so it never respawns for this user/level again.
            (function persistCoinForLevel(o) {
                try {
                    // Build same levelKey logic used in resetRunState to ensure consistent scoping.
                    let levelKey = 'gd_coins_custom_fallback';
                    if (selectedLevelIndex === -2 && selectedOnlineLevel && selectedOnlineLevel.id) {
                        levelKey = 'gd_coins_' + selectedOnlineLevel.id;
                    } else if (typeof selectedLevelIndex === 'number' && selectedLevelIndex >= 0) {
                        levelKey = 'gd_coins_main_' + selectedLevelIndex;
                    } else {
                        const s = JSON.stringify(customLevel || []);
                        let h = 2166136261 >>> 0;
                        for (let i = 0; i < s.length; i++) {
                            h ^= s.charCodeAt(i);
                            h = Math.imul(h, 16777619) >>> 0;
                        }
                        levelKey = 'gd_coins_custom_' + h;
                    }
                    const coinId = `${levelKey}::${Math.round(o.x)}_${Math.round(o.y)}_${Math.round(o.w||TILE_SIZE)}_${Math.round(o.h||TILE_SIZE)}`;
                    localStorage.setItem(coinId, '1');
                } catch (e) {
                    // ignore storage errors to avoid breaking gameplay
                }
            })(obj);

            // Award persistent "user coins" when playing a rated online level:
            // If the current run is an online level that has a rating entry (featured/rated),
            // count collected coins toward the player's persistent coins balance.
            try {
                const isOnlineRated = (selectedLevelIndex === -2 && selectedOnlineLevel && levelRatings.some(r => r.level_id === selectedOnlineLevel.id));
                if (isOnlineRated) {
                    playerStats.coins = (Number(playerStats.coins) || 0) + 1;
                    // persist immediately for durability
                    saveStats();
                    editorMessage = "Coin Collected (+1 user coin)";
                    editorMessageTimer = 45;
                }
            } catch (e) {
                // fallback: do nothing if any error occurs
            }
        }
        // Flip-only (36) and unflip-only (37) portals: force gravity state, standardized 3x1 hitbox
        else if (obj.type === 36) {
            const visH = TILE_SIZE * 3;
            const visW = TILE_SIZE;
            const centerX = obj.x + obj.w / 2;
            const centerY = obj.y + obj.h / 2;
            const portalHB = { x: centerX - visW/2, y: centerY - visH/2, w: visW, h: visH };
            
            if (checkCollision(hitbox, portalHB)) {
                // When entering flip-only portal, ensure player becomes upside-down (gravity inverted)
                if (!obj._lastEntered) {
                    player.gravityInverted = true;
                    player.vy = 0;
                    createOrbParticles(centerX, centerY, '#A020F0');
                    // Only mark as permanently triggered outside platformer mode
                    if (!platformerMode) obj._wasTriggered = true;
                }
                obj._lastEntered = true;
            } else {
                obj._lastEntered = false;
            }
        }
        else if (obj.type === 37) {
            const visH = TILE_SIZE * 3;
            const visW = TILE_SIZE;
            const centerX = obj.x + obj.w / 2;
            const centerY = obj.y + obj.h / 2;
            const portalHB = { x: centerX - visW/2, y: centerY - visH/2, w: visW, h: visH };

            if (checkCollision(hitbox, portalHB)) {
                // When entering unflip-only portal, ensure player becomes normal (gravity not inverted)
                if (!obj._lastEntered) {
                    player.gravityInverted = false;
                    player.vy = 0;
                    createOrbParticles(centerX, centerY, '#00FFFF');
                    // Only mark as permanently triggered outside platformer mode
                    if (!platformerMode) obj._wasTriggered = true;
                }
                obj._lastEntered = true;
            } else {
                obj._lastEntered = false;
            }
        }
        else if ([8,9,10,11,12,13,38].includes(obj.type)) {
            // Portal hitboxes are 3 blocks tall; gamemode portals use 1.5-block width while others remain 2 blocks.
            const visH = TILE_SIZE * 3;
            const gamemodeSet = new Set([8,9,10,11,12,38]);
            const visW = gamemodeSet.has(obj.type) ? TILE_SIZE * 1.5 : TILE_SIZE * 2;
            const centerX = obj.x + obj.w / 2;
            const centerY = obj.y + obj.h / 2;
            const portalHB = { x: centerX - visW/2, y: centerY - visH/2, w: visW, h: visH };

            // Only react to a portal when the player first enters it; mark it as triggered so it cannot be used again.
            if (checkCollision(hitbox, portalHB)) {
                // If this portal was already used, ignore further collisions
                if (obj._wasTriggered) {
                    // still mark as "inside" so exit detection works, but do nothing else
                    obj._lastEntered = true;
                    continue;
                }

                // Enter detection: only apply effects when the player wasn't already inside the portal last frame
                if (!obj._lastEntered) {
                    // dispatch by portal type
                    // When entering wave mode make the player visually & collision-wise a bit smaller.
                    // When entering other modes, restore the default size.
                    if (obj.type === 8) {
                        player.mode = 'wave';
                        player.angle = 0;
                        // shrink the player's visual/hit size slightly for wave feel
                        player.w = Math.max(16, TILE_SIZE - 12);
                        player.h = Math.max(16, TILE_SIZE - 12);
                        createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.wavePortal);
                        obj._wasTriggered = true;
                    }
                    else if (obj.type === 9) {
                        player.mode = 'cube';
                        player.angle = Math.round(player.angle/(Math.PI/2))*(Math.PI/2);
                        // restore default size when switching out of wave
                        player.w = TILE_SIZE - 4;
                        player.h = TILE_SIZE - 4;
                        createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.cubePortal);
                        obj._wasTriggered = true;
                    }
                    else if (obj.type === 11) {
                        player.mode = 'ship';
                        player.angle = 0;
                        player.w = TILE_SIZE - 4;
                        player.h = TILE_SIZE - 4;
                        createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.shipPortal);
                        obj._wasTriggered = true;
                    }
                    else if (obj.type === 12) {
                        player.mode = 'ball';
                        player.w = TILE_SIZE - 4;
                        player.h = TILE_SIZE - 4;
                        createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.ballPortal);
                        obj._wasTriggered = true;
                    }
                    else if (obj.type === 10) {
                        player.mode = 'ufo';
                        player.angle = 0;
                        player.w = TILE_SIZE - 4;
                        player.h = TILE_SIZE - 4;
                        createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.ufoPortal);
                        obj._wasTriggered = true;
                    }
                    else if (obj.type === 38) { // Swing Portal
                        player.mode = 'swing';
                        player.angle = 0;
                        player.w = TILE_SIZE - 4;
                        player.h = TILE_SIZE - 4;
                        createOrbParticles(obj.x + obj.w/2, obj.y + obj.h/2, COLORS.swingPortal);
                        obj._wasTriggered = true;
                    }
                    else if (obj.type === 13) {
                        levelComplete();
                        obj.active = false;
                        obj._wasTriggered = true;
                    }
                }
                obj._lastEntered = true;
            } else {
                // left the tall portal hitbox
                obj._lastEntered = false;
            }
        }
        // NEW COLOR TRIGGER LOGIC
        else if (obj.type === 14 && obj.active) {
             // Activation now happens when the player's center touches the infinite vertical line at the trigger's center X
             const lineX = obj.x + obj.w / 2;
             const playerCenterX = player.x + player.w / 2;
             const activationThreshold = 8; // pixels tolerance left/right of the line
             if (Math.abs(playerCenterX - lineX) <= activationThreshold) {
                 // Start a fade transition instead of instantly switching
                 const target = (obj.targetType === 'GROUND') ? 'GROUND' : 'BG';
                 const toRgb = hexToRgb(obj.triggerColor || COLORS.colorTrigger);
                 const fromHex = target === 'BG' ? gameBackgroundColor : gameFloorColor;
                 const fromRgb = hexToRgb(fromHex);
                 obj._fadeFrom = fromRgb;
                 obj._fadeTo = toRgb;
                 obj._fadeTarget = target;
                 obj.fadeProgress = 0;
                 if (obj.fadeSpeed === undefined) obj.fadeSpeed = 0.02;
                 obj._fading = true;
                 obj.active = false; // deactivate trigger after use
             }
        }
        // SPEED PORTALS
        else if (obj.type === 20 && checkCollision(hitbox, obj)) { player.speedMultiplier = 0.8; if(!obj._wasTriggered) createOrbParticles(obj.x+obj.w/2, obj.y+obj.h/2, COLORS.speedSlow); if (!platformerMode) obj._wasTriggered = true; }
        else if (obj.type === 21 && checkCollision(hitbox, obj)) { player.speedMultiplier = 1.0; if(!obj._wasTriggered) createOrbParticles(obj.x+obj.w/2, obj.y+obj.h/2, COLORS.speedNormal); if (!platformerMode) obj._wasTriggered = true; }
        else if (obj.type === 22 && checkCollision(hitbox, obj)) { player.speedMultiplier = 1.3; if(!obj._wasTriggered) createOrbParticles(obj.x+obj.w/2, obj.y+obj.h/2, COLORS.speedFast); if (!platformerMode) obj._wasTriggered = true; }
        else if (obj.type === 23 && checkCollision(hitbox, obj)) { player.speedMultiplier = 1.6; if(!obj._wasTriggered) createOrbParticles(obj.x+obj.w/2, obj.y+obj.h/2, COLORS.speedFaster); if (!platformerMode) obj._wasTriggered = true; }
        else if (obj.type === 24 && checkCollision(hitbox, obj)) { player.speedMultiplier = 2.0; if(!obj._wasTriggered) createOrbParticles(obj.x+obj.w/2, obj.y+obj.h/2, COLORS.speedFastest); if (!platformerMode) obj._wasTriggered = true; }
    }
}
function playerJump() {
    if (player.mode === 'cube' && player.onGround) {
        const force = getJumpForce(); player.vy = player.gravityInverted ? -force : force; player.onGround = false;
        // Do not flip/rotate the cube on jump to preserve expected visual stability.
        // Keep trail fade cycle behavior for jump visuals.
        player.trailFadeTimer = 0;
        player.trailFadeActive = true;
        player.trailAlpha = 0;
        // Disable any buffered input when a jump actually occurs
        player.bufferEnabled = false;
        player.bufferedJump = false;
    }
}

function createShipFireParticles(x, y) { for(let i=0; i<2; i++) particles.push({x: x-5+Math.random()*10, y: y-5+Math.random()*10, vx: -2-Math.random()*2, vy: (Math.random()-0.5)*2, life: 1.0, decay: 0.03, color: Math.random()>0.5 ? '#FF4500' : '#FFFF00'}); }

// New: swing fire emitter (renders a warm flame behind the swingcopter)
function createSwingFireParticles(x, y) {
    // emit a couple of small warm particles behind the swing to simulate continuous thrust
    for (let i = 0; i < 3; i++) {
        particles.push({
            x: x - 6 + (Math.random() - 0.5) * 6,
            y: y + (Math.random() - 0.5) * 8,
            vx: -1.5 - Math.random() * 1.5,
            vy: (Math.random() - 0.5) * 1.2,
            life: 0.6 + Math.random() * 0.6,
            decay: 0.04 + Math.random() * 0.03,
            color: Math.random() > 0.4 ? '#FF7A00' : '#FFCF66',
            size: 1 + Math.random() * 3
        });
    }
}
function createOrbParticles(x, y, col) { for(let i=0; i<10; i++) particles.push({x: x, y: y, vx: (Math.random()-0.5)*10, vy: (Math.random()-0.5)*10, life: 1.0, decay: 0.05, color: col}); }
function createDeathParticles(x, y) { for(let i=0; i<30; i++) particles.push({x: x, y: y, vx: (Math.random()-0.5)*15, vy: (Math.random()-0.5)*15, life: 1.0, decay: 0.05, color: COLORS.player}); }
function updateParticles(dt) { 
    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= (p.decay || 0.05) * dt;
        if (p.life <= 0) particles.splice(i, 1);
    }
    // Cap particle array to avoid runaway memory/CPU usage (reduced cap for performance)
    const PARTICLE_CAP = 200;
    if (particles.length > PARTICLE_CAP) {
        particles.splice(0, particles.length - PARTICLE_CAP);
    }
}

// Helper: linear interpolate between two RGB objects
function lerpRgb(a, b, t) {
    return {
        r: Math.round(a.r + (b.r - a.r) * t),
        g: Math.round(a.g + (b.g - a.g) * t),
        b: Math.round(a.b + (b.b - a.b) * t)
    };
}
function rgbObjToHex(o) { return rgbToHex(o.r, o.g, o.b); }

// Update any active color-trigger fades from both customLevel and currentLevel
function updateColorFades(dt) {
    // Advance any active color-trigger fades found in both currentLevel and customLevel.
    // dt is in "frames at 60fps" units (matches physics stepping), so fadeSpeed is treated per-frame.
    const handleObj = (obj) => {
        if (!obj || !obj._fading) return;
        if (typeof obj.fadeSpeed !== 'number') obj.fadeSpeed = 0.02;
        obj.fadeProgress = Math.min(1, (obj.fadeProgress || 0) + (obj.fadeSpeed * dt));
        const from = obj._fadeFrom || hexToRgb(obj._fadeFromHex || gameBackgroundColor);
        const to = obj._fadeTo || hexToRgb(obj.triggerColor || COLORS.colorTrigger);
        const t = obj.fadeProgress;
        const lerped = lerpRgb(from, to, t);
        const hex = rgbObjToHex(lerped);

        if (obj._fadeTarget === 'GROUND') {
            gameFloorColor = hex;
        } else {
            // default to BG
            gameBackgroundColor = hex;
        }

        // when complete, finalize and clear the fading flag
        if (obj.fadeProgress >= 1) {
            obj._fading = false;
            // ensure final color set exactly
            if (obj._fadeTarget === 'GROUND') gameFloorColor = rgbObjToHex(to);
            else gameBackgroundColor = rgbObjToHex(to);
            // cleanup helper fields
            delete obj._fadeFrom;
            delete obj._fadeTo;
            delete obj._fadeTarget;
        }
    };

    // Check both currentLevel and customLevel arrays for any active fades
    if (Array.isArray(currentLevel)) {
        for (const o of currentLevel) handleObj(o);
    }
    if (Array.isArray(customLevel)) {
        for (const o of customLevel) handleObj(o);
    }
}

function drawBackground(offsetX, offsetY, drawGrid = false, zoom = 1, groundOverride, textureScale = 1) {
    const vWidth = (canvas.width / renderScale) / zoom;
    const vHeight = (canvas.height / renderScale) / zoom;
    // allow callers to override the global ground Y for special views (menus, editor previews, etc.)
    const localGroundY = (typeof groundOverride === 'number') ? groundOverride : GROUND_Y;

    // Try to draw the preloaded background image to cover the viewport.
    // If the image isn't ready, fall back to the solid color fill.
    if (BG_IMG && BG_IMG.complete && BG_IMG.naturalWidth > 0) {
        // We render the image to cover the viewport. To avoid stretching oddities,
        // draw it as a cover; compute scale to cover vWidth x vHeight.
        const imgW = BG_IMG.naturalWidth;
        const imgH = BG_IMG.naturalHeight;
        // Increase base scale so the background appears larger and more prominent.
        // The multiplier (1.6) enlarges the texture while still tiling for parallax.
        // Apply textureScale so callers can request smaller/larger texture rendering (e.g., menu UI).
        const baseMultiplier = 1.6;
        const scale = Math.max(vWidth / imgW, vHeight / imgH) * baseMultiplier * (textureScale || 1);
        const drawW = imgW * scale;
        const drawH = imgH * scale;

        // center the image and account for camera offsets to give subtle parallax:
        // offsetX/offsetY are world-space; map them into small parallax offsets so background moves slightly.
        const parallaxFactor = 0.18; // small value for subtle movement
        const px = -((offsetX * parallaxFactor) % drawW);
        const py = -((offsetY * parallaxFactor) % drawH);

        // Tile the image enough to cover viewport (in case parallax shifted it)
        for (let ix = px - drawW; ix < vWidth; ix += drawW) {
            for (let iy = py - drawH; iy < vHeight; iy += drawH) {
                ctx.drawImage(BG_IMG, ix, iy, drawW, drawH);
            }
        }

        // Apply a tint over the tiled background so BG_IMG visually changes color with triggers.
        // Use multiply with a stronger color layer and then a subtle darkening to keep texture contrast
        ctx.save();
        try {
            const c = hexToRgb(gameBackgroundColor || '#004e92');
            // Multiply color layer (keeps texture luminance but gives clear color)
            ctx.globalCompositeOperation = 'multiply';
            // stronger, more saturated tint so the background appears vivid while preserving texture detail
            ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},0.90)`;
            ctx.fillRect(0, 0, vWidth, vHeight);
            // Return to normal blending and add a very subtle darkening to keep contrast without washing color
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = `rgba(0,0,0,0.04)`;
            ctx.fillRect(0, 0, vWidth, vHeight);
        } catch (e) {
            // Fallback: use a muted multiply tint
            const c = hexToRgb(gameBackgroundColor || '#004e92');
            ctx.globalCompositeOperation = 'multiply';
            ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},0.45)`;
            ctx.fillRect(0, 0, vWidth, vHeight);
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = `rgba(0,0,0,0.10)`;
            ctx.fillRect(0, 0, vWidth, vHeight);
        }
        ctx.restore();
    } else {
        // fallback solid fill if image not ready
        ctx.fillStyle = gameBackgroundColor; ctx.fillRect(0, 0, vWidth, vHeight + (drawGrid ? 1000 : 0));
    }
    
    // Draw Floor Fill (textured if floor image is loaded, otherwise fallback to solid)
    const groundScreenY = (typeof localGroundY !== 'undefined' ? localGroundY : GROUND_Y) - offsetY;
    if (groundScreenY < vHeight) {
        const floorHeight = vHeight - Math.max(groundScreenY, 0) + (drawGrid ? 1000 : 0);
        if (typeof FLOOR_IMG !== 'undefined' && FLOOR_IMG.complete && FLOOR_IMG.naturalWidth > 0) {
            // Tile the floor texture horizontally to cover the viewport area
            const imgW = FLOOR_IMG.naturalWidth;
            const imgH = FLOOR_IMG.naturalHeight;
            // Increase floor texture scale so floor tiling reads larger and more detailed.
            // Reduce the aggressive downscale (was /3) to a milder factor for a bigger floor visual.
            // Apply textureScale to allow UI callers to shrink the texture rendering.
            const scale = Math.max(1, (TILE_SIZE / imgH)) / 1.2 * (textureScale || 1);
            const drawW = imgW * scale;
            const drawH = imgH * scale;
            // vertical start should align with groundScreenY
            const startY = groundScreenY;
            // tile across the visible width
            for (let x = -((offsetX % drawW) + drawW); x < vWidth; x += drawW) {
                for (let y = startY; y < vHeight; y += drawH) {
                    ctx.drawImage(FLOOR_IMG, x, y, drawW, drawH);
                }
            }
            // overlay a tint to match floor color tone while preserving texture detail
            const fc = hexToRgb(gameFloorColor || '#002040');
            // use a subtle multiply then a slight darken to keep contrast on bright textures
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            // make floor tint much stronger to give the ground a richer, more colorful appearance
            ctx.fillStyle = `rgba(${fc.r},${fc.g},${fc.b},0.60)`;
            ctx.fillRect(0, groundScreenY, vWidth, floorHeight);
            ctx.globalCompositeOperation = 'source-over';
            // keep a tiny dark overlay to preserve texture contrast without desaturating
            ctx.fillStyle = 'rgba(0,0,0,0.04)';
            ctx.fillRect(0, groundScreenY, vWidth, floorHeight);
            ctx.restore();
        } else {
            ctx.fillStyle = gameFloorColor;
            ctx.fillRect(0, groundScreenY, vWidth, floorHeight);
        }
    }
    
    // Optional grid overlay (when requested)
    if (drawGrid) {
        ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1;
        const offX = offsetX % TILE_SIZE; const offY = offsetY % TILE_SIZE;
        ctx.beginPath();
        for (let x = -offX; x < vWidth + offsetX; x += TILE_SIZE) { 
            let maxY = vHeight + offsetY; if (groundScreenY < maxY) maxY = groundScreenY;
            if (maxY > 0) { ctx.moveTo(x, 0); ctx.lineTo(x, maxY); }
        }
        for (let y = -offY; y < vHeight + offsetY; y += TILE_SIZE) { 
            if (y <= GROUND_Y) { ctx.moveTo(0, y); ctx.lineTo(vWidth + offsetX, y); }
        }
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, groundScreenY); ctx.lineTo(vWidth + offsetX, groundScreenY); ctx.stroke();
    }
}

/* Event overlay system: renders seasonal decorations (birthday/confetti; christmas/snow & lights; halloween/pumpkins; easter/eggs; summer/sun & beach balls).
   This function is lightweight vector drawing so it works without additional assets and is called from menus/editor/game view. */
function drawEventOverlays() {
    try {
        const vWidth = canvas.width / renderScale;
        const vHeight = canvas.height / renderScale;
        ctx.save();
        ctx.scale(renderScale, renderScale);

        const mode = (EVENT_MODES && EVENT_MODES.active) ? EVENT_MODES.active : 'none';
        if (mode === 'none') { ctx.restore(); return; }

        // Birthday: confetti + party lights + hanging banners
        function drawBirthday() {
            // banners
            for (let k = 0; k < 6; k++) {
                const bx = (k * 140 + (frameCount * 0.8)) % (vWidth + 160) - 80;
                const by = 28 + Math.sin((k + frameCount * 0.02)) * 6;
                ctx.save();
                ctx.fillStyle = ['#FF7AB6','#FFD36A','#9EEB9E'][k % 3];
                ctx.beginPath();
                ctx.moveTo(bx - 18, by);
                ctx.lineTo(bx + 36, by);
                ctx.lineTo(bx + 18, by + 18);
                ctx.lineTo(bx - 36, by + 18);
                ctx.closePath();
                ctx.globalAlpha = 0.95;
                ctx.fill();
                ctx.restore();
            }
            // confetti (larger and more varied)
            for (let i = 0; i < 26; i++) {
                const x = (i * 97 + (frameCount * 9)) % (vWidth + 120) - 60;
                const y = 40 + ((i * 41 + (frameCount * 2)) % Math.max(120, vHeight * 0.5));
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(((i * 37 + frameCount) % 360) * Math.PI / 180);
                ctx.fillStyle = ['#FF5EAA','#FFD24D','#5EEBCF','#66D9FF','#A66DFF'][i % 5];
                ctx.fillRect(-5, -3, 10, 6);
                ctx.restore();
            }
            // party lights
            for (let i = 0; i < 18; i++) {
                const lx = 24 + i * 40;
                const ly = 56 + Math.sin((frameCount*0.06 + i)) * 2;
                ctx.beginPath();
                ctx.fillStyle = ['#FF6B6B','#FFD166','#9EEBCF'][i % 3];
                ctx.arc(lx, ly, 5 + Math.abs(Math.sin(frameCount * 0.03 + i)) * 3, 0, Math.PI*2);
                ctx.fill();
            }
            // banner label
            ctx.save();
            ctx.fillStyle = '#222';
            ctx.fillRect(12, 12, 220, 34);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(12,12,220,34);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('BIRTHDAY: PARTY THEMES ON', 20, 34);
            ctx.restore();
        }

        // Christmas: falling snow + garland + soft lights
        function drawChristmas() {
            for (let i = 0; i < 40; i++) {
                const x = ((i * 123 + frameCount * 1.2) % (vWidth + 160)) - 80;
                const y = -20 + ((i * 73 + frameCount * 0.9) % (vHeight * 0.6));
                ctx.save();
                ctx.globalAlpha = 0.75;
                ctx.fillStyle = "#FFF";
                ctx.beginPath();
                ctx.arc(x, y, 1.5 + (i % 3), 0, Math.PI*2);
                ctx.fill();
                ctx.restore();
            }
            // garland with bulbs
            ctx.save();
            for (let i = 0; i < 22; i++) {
                const lx = 24 + i * (vWidth / 22);
                const ly = 56 + Math.sin(frameCount * 0.02 + i) * 3;
                ctx.fillStyle = i % 3 === 0 ? '#FF4D4D' : (i % 3 === 1 ? '#88FF66' : '#66D9FF');
                ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI*2); ctx.fill();
            }
            ctx.restore();
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('CHRISTMAS: SNOW & LIGHTS', 20, 34);
            ctx.restore();
        }

        // Halloween: stronger themed decorations (fog, pumpkins, bats, eerie lights, haunted vignette)
        function drawHalloween() {
            // subtle low fog across ground
            const fogHeight = Math.min(120, Math.max(80, vHeight * 0.12));
            const fogY = vHeight - fogHeight - 10;
            const fogGrad = ctx.createLinearGradient(0, fogY, 0, vHeight);
            fogGrad.addColorStop(0, 'rgba(30,10,25,0.0)');
            fogGrad.addColorStop(0.3, 'rgba(30,10,25,0.06)');
            fogGrad.addColorStop(1, 'rgba(30,10,25,0.35)');
            ctx.save();
            ctx.fillStyle = fogGrad;
            ctx.fillRect(0, fogY, vWidth, fogHeight + 30);
            ctx.restore();

            // large eerie moon top-left with drifting clouds
            const moonX = 100 + Math.sin(frameCount * 0.01) * 8;
            const moonY = 80 + Math.cos(frameCount * 0.013) * 4;
            ctx.save();
            ctx.beginPath();
            ctx.fillStyle = '#FFDFA6';
            ctx.arc(moonX, moonY, 46, 0, Math.PI*2);
            ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.beginPath();
            ctx.arc(moonX - 10, moonY - 8, 30, 0, Math.PI*2); ctx.fill();
            ctx.restore();

            // drifting clouds (semi-transparent)
            for (let i = 0; i < 6; i++) {
                const cx = (i * 240 + frameCount * (0.2 + i * 0.03)) % (vWidth + 280) - 140;
                const cy = 60 + Math.sin((frameCount * 0.01 + i) ) * 10;
                ctx.save();
                ctx.fillStyle = 'rgba(12,6,20,0.42)';
                ctx.beginPath();
                ctx.ellipse(cx, cy, 80, 26, 0, 0, Math.PI*2);
                ctx.fill();
                ctx.restore();
            }

            // bats silhouette (animated sweep)
            for (let b = 0; b < 8; b++) {
                const bx = (b * 160 + frameCount * (2 + b * 0.4)) % (vWidth + 200) - 100;
                const by = 110 + Math.sin(frameCount * 0.02 + b) * 18;
                const scale = 0.9 + Math.sin(frameCount * 0.04 + b) * 0.12;
                ctx.save();
                ctx.translate(bx, by);
                ctx.scale(scale, scale);
                ctx.fillStyle = 'rgba(6,6,6,0.95)';
                ctx.beginPath();
                ctx.moveTo(-18,0);
                ctx.quadraticCurveTo(-10,-12, 0,-4);
                ctx.quadraticCurveTo(8,-12, 18,0);
                ctx.quadraticCurveTo(8,4, 0,0);
                ctx.quadraticCurveTo(-8,4, -18,0);
                ctx.fill();
                ctx.restore();
            }

            // pumpkins along ground (more detailed with carved faces and subtle glow)
            for (let i = 0; i < Math.min(12, Math.floor(vWidth / 120)); i++) {
                const x = (i * 96 + (frameCount * 1.5)) % (vWidth + 140) - 60;
                const baseY = vHeight - 62 + Math.sin((frameCount*0.012 + i)) * 4;
                ctx.save();
                // body
                ctx.fillStyle = '#FF7A00';
                ctx.beginPath();
                ctx.ellipse(x, baseY, 22, 18, 0, 0, Math.PI*2);
                ctx.fill();
                // stem
                ctx.fillStyle = '#3A2A12';
                ctx.fillRect(x - 4, baseY - 22, 8, 6);
                // carved eyes/mouth glow
                ctx.fillStyle = 'rgba(255,220,120,0.95)';
                ctx.beginPath();
                ctx.moveTo(x - 8, baseY - 2);
                ctx.lineTo(x - 2, baseY - 6);
                ctx.lineTo(x + 2, baseY - 2);
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(x - 6, baseY + 6);
                ctx.lineTo(x + 6, baseY + 6);
                ctx.lineTo(x + 2, baseY + 12);
                ctx.lineTo(x - 2, baseY + 12);
                ctx.closePath();
                ctx.fill();

                // subtle inner glow overlay
                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = 'rgba(255,180,60,0.06)';
                ctx.beginPath();
                ctx.ellipse(x, baseY, 30, 24, 0, 0, Math.PI*2);
                ctx.fill();
                ctx.restore();
            }

            // haunted label + toggle-like banner
            ctx.save();
            ctx.fillStyle = '#111';
            ctx.fillRect(12, 12, 220, 34);
            ctx.strokeStyle = '#FF7A00';
            ctx.strokeRect(12,12,220,34);
            ctx.fillStyle = '#FF7A00';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('HALLOWEEN: SPOOKY MODE', 20, 34);
            ctx.restore();
        }

        // Easter: pastel eggs + ribbons
        function drawEaster() {
            for (let i = 0; i < 14; i++) {
                const x = (i * 84 + frameCount * 1.1) % (vWidth + 140) - 70;
                const y = vHeight - 88 - (i % 3) * 6;
                ctx.save();
                const colors = ['#FFD1DC','#B5EAEA','#FFF3B0','#D1C4E9','#FFCC80'];
                ctx.fillStyle = colors[i % colors.length];
                ctx.beginPath();
                ctx.ellipse(x, y, 12, 16, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.12)';
                ctx.stroke();
                ctx.restore();
            }
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('EASTER: PASTEL EGGS', 20, 34);
            ctx.restore();
        }

        // Valentines: hearts, rose petals, love banner, soft pink glow
        function drawValentines() {
            // soft pink vignette & glow
            const grad = ctx.createRadialGradient(vWidth/2, vHeight/2, 0, vWidth/2, vHeight/2, Math.max(vWidth, vHeight));
            grad.addColorStop(0, 'rgba(255,200,220,0.08)');
            grad.addColorStop(0.6, 'rgba(255,180,200,0.03)');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.save();
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, vWidth, vHeight);

            // drifting rose petals
            for (let i = 0; i < 28; i++) {
                const x = ((i * 73 + frameCount * (0.8 + (i%3)*0.12)) % (vWidth + 160)) - 80;
                const y = 80 + ((i * 41 + (frameCount * 1.1)) % Math.max(120, vHeight * 0.65));
                ctx.save();
                ctx.translate(x + Math.sin(frameCount * 0.01 + i) * 6, y + Math.cos(frameCount * 0.012 + i) * 6);
                ctx.rotate((frameCount * 0.006 + i) % Math.PI);
                ctx.fillStyle = ['#FF6BBA','#FF99C8','#FF5E8D'][i % 3];
                ctx.beginPath();
                ctx.moveTo(0, -6);
                ctx.quadraticCurveTo(5, -2, 6, 4);
                ctx.quadraticCurveTo(0, 8, -6, 4);
                ctx.quadraticCurveTo(-5, -2, 0, -6);
                ctx.fill();
                ctx.restore();
            }

            // heart balloons floating upward
            for (let i = 0; i < 6; i++) {
                const hx = 60 + i * 110 + Math.sin(frameCount * 0.02 + i) * 8;
                const hy = 120 + Math.cos(frameCount * 0.015 + i) * 10;
                ctx.save();
                ctx.translate(hx, hy);
                const scale = 1.0 + Math.sin(frameCount * 0.02 + i) * 0.03;
                ctx.scale(scale, scale);
                ctx.fillStyle = i % 2 === 0 ? '#FF4D8A' : '#FF9AB3';
                ctx.beginPath();
                ctx.moveTo(0, -12);
                ctx.bezierCurveTo(12, -28, 36, -12, 0, 12);
                ctx.bezierCurveTo(-36, -12, -12, -28, 0, -12);
                ctx.closePath();
                ctx.fill();
                // twine
                ctx.strokeStyle = 'rgba(200,100,120,0.6)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(0, 12);
                ctx.lineTo(0, 38 + (i%2)*10);
                ctx.stroke();
                ctx.restore();
            }

            // Garland of small hearts across top as a banner
            for (let k = 0; k < 9; k++) {
                const bx = (k * 90 + (frameCount * 0.4)) % (vWidth + 160) - 80;
                const by = 40 + Math.sin((k + frameCount * 0.02)) * 4;
                ctx.save();
                ctx.fillStyle = ['#FF8AA0','#FF5E9A','#FFD1E6'][k % 3];
                ctx.beginPath();
                ctx.moveTo(bx - 6, by);
                ctx.bezierCurveTo(bx - 2, by - 8, bx + 6, by - 8, bx + 10, by);
                ctx.bezierCurveTo(bx + 6, by + 10, bx - 2, by + 10, bx - 6, by);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }

            // central Valentine banner text
            ctx.save();
            ctx.fillStyle = '#222';
            ctx.fillRect(vWidth/2 - 220, 12, 440, 38);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(vWidth/2 - 220,12,440,38);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px Segoe UI';
            ctx.textAlign = 'center';
            ctx.fillText('VALENTINES: LOVE & PARTIES', vWidth/2, 36);
            ctx.restore();

            ctx.restore();
        }

        // Thanksgiving: warm harvest decorations, falling leaves and pumpkins/banners
        function drawThanksgiving() {
            // warm vignette
            const grad = ctx.createLinearGradient(0, 0, 0, vHeight);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, 'rgba(30,10,0,0.22)');
            ctx.save();
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, vWidth, vHeight);

            // falling leaves
            for (let i = 0; i < 24; i++) {
                const x = ((i * 97 + frameCount * (0.8 + i * 0.03)) % (vWidth + 160)) - 80;
                const y = 80 + ((i * 41 + (frameCount * 0.9)) % Math.max(120, vHeight * 0.6));
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate((frameCount * 0.02 + i) % Math.PI);
                const colors = ['#D2691E','#A0522D','#CD853F','#8B4513'];
                ctx.fillStyle = colors[i % colors.length];
                ctx.beginPath();
                ctx.ellipse(0, 0, 8, 12, Math.PI/6, 0, Math.PI*2);
                ctx.fill();
                ctx.restore();
            }

            // small harvest pumpkins along ground
            for (let i = 0; i < Math.min(10, Math.floor(vWidth / 120)); i++) {
                const x = (i * 120 + (frameCount * 0.9)) % (vWidth + 140) - 60;
                const baseY = vHeight - 72 + Math.sin((frameCount*0.01 + i)) * 3;
                ctx.save();
                ctx.fillStyle = '#FF8C00';
                ctx.beginPath();
                ctx.ellipse(x, baseY, 18, 14, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#4B2E05';
                ctx.fillRect(x - 4, baseY - 18, 8, 8);
                ctx.restore();
            }

            // banner
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('THANKSGIVING: HARVEST & THANKS', 20, 34);
            ctx.restore();
        }

        // Summer: sun & beach balls (already good, just label)
        function drawSummer() {
            const sx = vWidth - 80, sy = 80;
            ctx.save();
            const sunR = 36 + Math.sin(frameCount*0.03) * 3;
            ctx.fillStyle = '#FFD24D';
            ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI*2); ctx.fill();
            for (let i = 0; i < 8; i++) {
                const x = (i * 150 + (frameCount * 2.2)) % (vWidth + 200) - 100;
                const y = vHeight - 120 + Math.sin((frameCount*0.02 + i) ) * 8;
                ctx.beginPath();
                ctx.fillStyle = ['#FF4D4D','#4DA6FF','#FFD24D'][i % 3];
                ctx.arc(x, y, 10 + (i % 3), 0, Math.PI*2);
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.6)';
                ctx.stroke();
            }
            ctx.restore();
            ctx.save();
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Segoe UI';
            ctx.fillText('SUMMER: SUN & BEACH', 20, 34);
            ctx.restore();
        }

        // Dispatch to the enhanced versions (including new Valentines & added events)
        if (mode === 'birthday') {
            drawBirthday();
        } else if (mode === 'valentines') {
            drawValentines();
        } else if (mode === 'christmas') {
            drawChristmas();
        } else if (mode === 'halloween') {
            drawHalloween();
        } else if (mode === 'easter') {
            drawEaster();
        } else if (mode === 'summer') {
            drawSummer();
        }

        ctx.restore();
    } catch (e) {
        // silent fail to avoid breaking rendering
    }
}

function updateButtonAnim(btn) {
    const dx = mouseX - btn.x; const dy = mouseY - btn.y;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < btn.r) { btn.targetScale = 1.2; } else { btn.targetScale = 1.0; }
    btn.scale += (btn.targetScale - btn.scale) * 0.2;
}

// Bounce animation for click-down feedback (idempotent per button)
function bounceButton(btn) {
    if (!btn) return;
    if (btn._bouncing) return;
    btn._bouncing = true;
    // keyframes: [scale, time(ms)] relative durations
    const keyframes = [
        { s: 0.82, t: 60 },   // quick press down
        { s: 1.18, t: 160 },  // pop up
        { s: 0.96, t: 90 },   // slight undershoot
        { s: 1.00, t: 110 }   // settle
    ];
    let i = 0;
    const start = performance.now();
    const total = keyframes.reduce((a,b)=>a+b.t,0);
    let prevTime = start;
    // store starting scale to interpolate smoothly
    const from = btn.scale || 1.0;
    // chain through keyframes with requestAnimationFrame
    const runFrame = (now) => {
        const elapsed = now - start;
        // find which segment we're in
        let acc = 0, seg = 0;
        while (seg < keyframes.length && elapsed > (acc + keyframes[seg].t)) {
            acc += keyframes[seg].t;
            seg++;
        }
        if (seg >= keyframes.length) {
            btn.scale = 1.0;
            btn._bouncing = false;
            return;
        }
        const segStartScale = (seg === 0) ? from : keyframes[seg-1].s;
        const segEndScale = keyframes[seg].s;
        const segElapsed = elapsed - acc;
        const segDur = keyframes[seg].t;
        const u = Math.max(0, Math.min(1, segDur > 0 ? segElapsed / segDur : 1));
        // easeOutCubic for nice feel
        const ease = (u) => 1 - Math.pow(1 - u, 3);
        btn.scale = segStartScale + (segEndScale - segStartScale) * ease(u);
        // schedule next
        requestAnimationFrame(runFrame);
    };
    requestAnimationFrame(runFrame);
}

let leaderboardTab = 'STARS';
// Settings UI tab state (split settings into categories)
let settingsTab = 'VISUAL'; // options: VISUAL, AUDIO, GAMEPLAY, SOCIAL

function drawLeaderboard() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    ctx.fillStyle = "white"; ctx.font = "bold 40px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("LEADERBOARD", vWidth/2, 50);

    const cx = vWidth / 2;
    const tabs = [
        { id: 'STARS', label: 'STARS' },
        { id: 'ORBS', label: 'MONEY' },
        { id: 'PLAY', label: 'TIME' },
        { id: 'CREATORS', label: 'MAKER' },
        { id: 'DEMONS', label: 'DEMONS COMPLETED' } // new tab to show demon completions
    ];

    tabs.forEach((t, i) => {
        const x = cx - 205 + i * 105;
        ctx.fillStyle = leaderboardTab === t.id ? "#00FF00" : "#444";
        roundRect(ctx, x, 80, 100, 36, 6, true, true);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; roundRect(ctx, x, 80, 100, 36, 6, false, true);
        ctx.fillStyle = leaderboardTab === t.id ? "black" : "white";
        ctx.font = "bold 14px Segoe UI";
        ctx.fillText(t.label, x + 50, 104);
    });

    const listX = (vWidth - 460) / 2;
    const listY = 130;
    // Panel background with subtle shadow to remove flatness
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 18;
    roundRect(ctx, listX - 10, listY - 10, 460 + 20, 300, 10, true, false);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
    roundRect(ctx, listX - 10, listY - 10, 460 + 20, 300, 10, false, true);

    // Deduplicate the leaderboard list by username to ensure one entry per player
    const userMap = {};
    globalStats.forEach(s => {
        if (!s.username) return;
        if (!userMap[s.username]) {
            userMap[s.username] = s;
        } else {
            // Keep the record with the most progress if multiple exist for one user
            const existing = userMap[s.username];
            if ((s.stars || 0) > (existing.stars || 0) || (s.playtime || 0) > (existing.playtime || 0)) {
                userMap[s.username] = s;
            }
        }
    });
    const uniqueStats = Object.values(userMap);

    let listData = [];
    if (leaderboardTab === 'STARS') {
        listData = [...uniqueStats].sort((a,b) => (b.stars||0) - (a.stars||0)).slice(0, 10)
            .map(s => ({ username: s.username, value: (s.stars||0) + " ⭐" }));
    } else if (leaderboardTab === 'ORBS') {
        listData = [...uniqueStats].sort((a,b) => (b.orbs||0) - (a.orbs||0)).slice(0, 10)
            .map(s => ({ username: s.username, value: (s.orbs||0) + " Money" }));
    } else if (leaderboardTab === 'PLAY') {
        listData = [...uniqueStats].sort((a,b) => (b.playtime||0) - (a.playtime||0)).slice(0, 10)
            .map(s => {
                const h = Math.floor((s.playtime||0) / 3600);
                const m = Math.floor(((s.playtime||0) % 3600) / 60);
                return { username: s.username, value: h + "h " + m + "m" };
            });
    } else if (leaderboardTab === 'CREATORS') {
        const counts = {};
        const ratedIds = new Set(levelRatings.map(r => r.level_id));
        onlineLevels.forEach(lvl => { if (ratedIds.has(lvl.id)) counts[lvl.username] = (counts[lvl.username]||0) + 1; });
        listData = Object.entries(counts).map(([username, count]) => ({ username, count }))
            .sort((a,b) => b.count - a.count).slice(0, 10)
            .map(s => ({ username: s.username, value: s.count + " Rated Levels" }));
    } else if (leaderboardTab === 'DEMONS') {
        // Count completed Hard Demon ratings per user (interpretation: demon completions)
        const demonCounts = {};
        levelRatings.forEach(r => {
            if (!r || !r.username) return;
            if (r.difficulty && r.difficulty.toLowerCase().includes('demon')) {
                demonCounts[r.username] = (demonCounts[r.username] || 0) + 1;
            }
        });
        listData = Object.entries(demonCounts).map(([username, count]) => ({ username, count }))
            .sort((a,b) => b.count - a.count).slice(0, 10)
            .map(s => ({ username: s.username, value: s.count + " Demons" }));
    }

    listData.forEach((item, i) => {
        const itemY = listY + i * 30;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.04)" : "transparent";
        ctx.fillRect(listX, itemY, 460, 30);
        ctx.fillStyle = "white"; ctx.font = "16px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText(`${i+1}. ${item.username}`, listX + 20, itemY + 22);
        ctx.textAlign = "right";
        ctx.fillText(item.value, listX + 440, itemY + 22);
    });

    ctx.fillStyle = "#444";
    roundRect(ctx, 20, 20, 80, 40, 6, true, true);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; roundRect(ctx, 20, 20, 80, 40, 6, false, true);
    ctx.fillStyle = "white"; ctx.textAlign = "center"; ctx.fillText("BACK", 60, 46);
    ctx.textAlign = "start";
}

function drawMenu() {
    // make the main menu ground visually lower (closer to bottom) and shorter: shift down by 1 tile and use a smaller ground band
    // drawBackground with textureScale set to 0.5 to render background and floor textures at half size in the main menu
    drawBackground(menuScrollX, 0, false, 1, GROUND_Y - TILE_SIZE * 1, 0.5); 
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;

    // Draw ambient floating menu icons behind UI so they appear beneath buttons and panels
    // ensure icons are drawn early (behind subsequent UI draw calls)
    menuAmbientIcons.forEach(icon => {
        // simple wrap-around visibility check so tiny offscreen icons aren't drawn
        if (icon.x + icon.size < -200 || icon.x - icon.size > vWidth + 200) return;
        // pass the icon's current animated angle so it rotates when jumping
        drawPlayerSkin(ctx, icon.x, icon.y, icon.size, playerSkin, playerColor, icon.angle || 0, 'cube', false);
    });

    // Event overlay: seasonal decorative visuals (birthday / christmas / halloween / easter / summer)
    try { drawEventOverlays(); } catch (e) { /* ignore overlay errors */ }

    // Draw Stats Top Left (stars, orbs, user-coins)
    ctx.fillStyle = "white"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
    ctx.shadowBlur = 4; ctx.shadowColor = "black";
    if (STAR_IMG && STAR_IMG.complete) {
        ctx.drawImage(STAR_IMG, 18, 12, 22, 22);
        ctx.fillText(playerStats.stars, 45, 30);
    } else {
        ctx.fillText("⭐ " + playerStats.stars, 20, 30);
    }

    ctx.fillStyle = "#00BFFF";
    if (ORB_IMG && ORB_IMG.complete) {
        ctx.drawImage(ORB_IMG, 18, 38, 22, 22);
        ctx.fillText(playerStats.orbs, 45, 55);
    } else {
        ctx.fillText("🔵 " + playerStats.orbs, 20, 55);
    }

    // New: display persistent user coins on the main menu (uses COIN_IMG if available)
    ctx.fillStyle = "#FFD700";
    if (COIN_IMG && COIN_IMG.complete) {
        ctx.drawImage(COIN_IMG, 18, 64, 22, 22);
        ctx.fillText(playerStats.coins, 45, 81);
    } else {
        ctx.fillText("🟡 " + playerStats.coins, 20, 81);
    }

    // Expose a clickable top-left profile area so users can open their own profile by clicking the stats block
    // stored on the canvas context so handleInput can reference it
    try {
        ctx._topProfileArea = { x: 10, y: 8, w: 120, h: 80 }; // covers icons + counts
    } catch (e) {
        // ignore if ctx isn't available for some reason
    }

    // Draw logo image if available, fallback to text
    if (typeof LOGO_IMG !== 'undefined' && LOGO_IMG.complete && LOGO_IMG.naturalWidth > 0) {
        // Reduce the displayed logo size so it no longer dominates the main menu.
        // Use a smaller maximum width and a slightly tighter viewport fraction.
        const maxLogoW = Math.min(320, vWidth * 0.45);
        const ratio = LOGO_IMG.naturalHeight / LOGO_IMG.naturalWidth;
        const logoW = Math.max(96, Math.round(maxLogoW));
        const logoH = Math.round(logoW * ratio);
        const logoX = (vWidth / 2) - (logoW / 2);
        const logoY = (vHeight / 2) - 105 - (logoH / 2) + 8;
        ctx.drawImage(LOGO_IMG, logoX, logoY, logoW, logoH);

        // subtitle removed per design change (no "JS CLONE" text)
    } else {
        // Fallback text logo also reduced to a smaller size to match the image sizing change.
        ctx.fillStyle = "white"; ctx.font = "bold 36px Segoe UI"; ctx.shadowColor = "cyan"; ctx.shadowBlur = 20; ctx.textAlign = "center";
        ctx.fillText("GEOMETRY DASH", vWidth/2, vHeight/2 - 105); 
        // subtitle intentionally omitted
    }
    updateButtonAnim(MENU_BUTTONS.play); updateButtonAnim(MENU_BUTTONS.skins); updateButtonAnim(MENU_BUTTONS.editor); updateButtonAnim(MENU_BUTTONS.online); updateButtonAnim(MENU_BUTTONS.leaderboard);
    
    // Draw Textures for main buttons instead of circles
    // preserve texture aspect ratio so images don't look vertically squashed/flat
    const drawTexBtn = (btn, img) => {
        const s = (btn.scale || 1.0);
        ctx.save();
        ctx.translate(btn.x, btn.y);
        ctx.scale(s, s);
        ctx.translate(-btn.x, -btn.y);

        // for square-style button, render a rounded rect box; otherwise render circle-based texture area
        if (btn.square) {
            const corner = Math.round(btn.r * 0.28);
            const drawW = btn.r * 2;
            const drawH = btn.r * 2;
            const drawX = btn.x - drawW / 2;
            const drawY = btn.y - drawH / 2;

            // draw textured square (rounded)
            ctx.save();
            // Clip to rounded rect
            ctx.beginPath();
            const r = { tl: corner, tr: corner, br: corner, bl: corner };
            ctx.moveTo(drawX + r.tl, drawY);
            ctx.lineTo(drawX + drawW - r.tr, drawY);
            ctx.quadraticCurveTo(drawX + drawW, drawY, drawX + drawW, drawY + r.tr);
            ctx.lineTo(drawX + drawW, drawY + drawH - r.br);
            ctx.quadraticCurveTo(drawX + drawW, drawY + drawH, drawX + drawW - r.br, drawY + drawH);
            ctx.lineTo(drawX + r.bl, drawY + drawH);
            ctx.quadraticCurveTo(drawX, drawY + drawH, drawX, drawY + drawH - r.bl);
            ctx.lineTo(drawX, drawY + r.tl);
            ctx.quadraticCurveTo(drawX, drawY, drawX + r.tl, drawY);
            ctx.closePath();
            ctx.clip();

            if (img && img.complete && img.naturalWidth > 0) {
                const iw = img.naturalWidth, ih = img.naturalHeight;
                const ar = iw / ih;
                let fitW = drawW, fitH = drawH;
                if (ar > 1) { fitW = drawW; fitH = Math.round(drawW / ar); }
                else { fitH = drawH; fitW = Math.round(drawH * ar); }
                ctx.drawImage(img, btn.x - fitW / 2, btn.y - fitH / 2, fitW, fitH);
            } else {
                // fallback filled square
                ctx.fillStyle = btn.color || '#888';
                ctx.fillRect(drawX, drawY, drawW, drawH);
                ctx.strokeStyle = 'rgba(255,255,255,0.06)';
                ctx.lineWidth = 1;
                roundRect(ctx, drawX, drawY, drawW, drawH, corner, false, true);
            }
            ctx.restore();

            // white outline for emphasis
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#FFFFFF';
            roundRect(ctx, drawX, drawY, drawW, drawH, corner, false, true);
        } else {
            // original circle-based texture rendering path
            const radius = Math.round(btn.r * 0.5);
            const drawW = btn.r * 2;
            const drawH = btn.r * 2;
            const drawX = btn.x - drawW / 2;
            const drawY = btn.y - drawH / 2;

            if (img && img.complete && img.naturalWidth > 0) {
                ctx.save();
                ctx.beginPath();
                const r = { tl: radius, tr: radius, br: radius, bl: radius };
                ctx.moveTo(drawX + r.tl, drawY);
                ctx.lineTo(drawX + drawW - r.tr, drawY);
                ctx.quadraticCurveTo(drawX + drawW, drawY, drawX + drawW, drawY + r.tr);
                ctx.lineTo(drawX + drawW, drawY + drawH - r.br);
                ctx.quadraticCurveTo(drawX + drawW, drawY + drawH, drawX + drawW - r.br, drawY + drawH);
                ctx.lineTo(drawX + r.bl, drawY + drawH);
                ctx.quadraticCurveTo(drawX, drawY + drawH, drawX, drawY + drawH - r.bl);
                ctx.lineTo(drawX, drawY + r.tl);
                ctx.quadraticCurveTo(drawX, drawY, drawX + r.tl, drawY);
                ctx.closePath();
                ctx.clip();

                const iw = img.naturalWidth, ih = img.naturalHeight;
                const ar = iw / ih;
                let fitW = drawW, fitH = drawH;
                if (ar > 1) { fitW = drawW; fitH = Math.round(drawW / ar); }
                else { fitH = drawH; fitW = Math.round(drawH * ar); }

                ctx.drawImage(img, btn.x - fitW / 2, btn.y - fitH / 2, fitW, fitH);
                ctx.restore();

                ctx.strokeStyle = 'rgba(255,255,255,0.06)';
                ctx.lineWidth = 1;
                roundRect(ctx, drawX, drawY, drawW, drawH, radius, false, true);
            } else {
                drawButton(btn);
            }
        }

        ctx.restore();
    };

    drawTexBtn(MENU_BUTTONS.play, MENU_TEXTURES.play);
    // Endless mode small square above Play
    (function drawEndlessBtn(btn) {
        try {
            const s = btn.scale || 1.0;
            const size = btn.r * 2;
            const drawX = btn.x - size/2;
            const drawY = btn.y - size/2;
            ctx.save();
            ctx.translate(btn.x, btn.y);
            ctx.scale(s, s);
            ctx.translate(-btn.x, -btn.y);
            ctx.fillStyle = btn.color;
            // draw as rounded square
            roundRect(ctx, drawX, drawY, size, size, 6, true, true);
            ctx.fillStyle = "#000";
            ctx.font = "bold 10px Segoe UI";
            ctx.textAlign = "center";
            ctx.fillText(btn.label, btn.x, btn.y + 4);
            ctx.restore();
        } catch (e) {}
    })(MENU_BUTTONS.endless);
    // draw Daily button icon (owner-managed daily level) with a thin white rounded outline for emphasis
    drawTexBtn(MENU_BUTTONS.daily, MENU_TEXTURES.daily);
    (function drawDailyOutline(btn) {
        try {
            const s = btn.scale || 1.0;
            const radius = Math.round((btn.r * 1.0) * 0.65);
            const drawW = btn.r * 2 * s;
            const drawH = btn.r * 2 * s;
            const drawX = btn.x - drawW / 2;
            const drawY = btn.y - drawH / 2;
            ctx.save();
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#FFFFFF";
            roundRect(ctx, drawX, drawY, drawW, drawH, radius, false, true);
            ctx.restore();
        } catch (e) {}
    })(MENU_BUTTONS.daily);

    // Owner-only Drag button (rendered as texture button like others)


    drawTexBtn(MENU_BUTTONS.skins, MENU_TEXTURES.skins);
    drawTexBtn(MENU_BUTTONS.editor, MENU_TEXTURES.editor);
    drawTexBtn(MENU_BUTTONS.online, MENU_TEXTURES.online);
    // GDDP button (rounded gddp.png icon)
    // Draw GDDP with its dedicated texture
    drawTexBtn(MENU_BUTTONS.gddp, MENU_TEXTURES.gddp);
    // Hall of Fame quick-access (round, white outline)
    drawTexBtn(MENU_BUTTONS.halloffame, MENU_TEXTURES.halloffame);
    // Hall of Fame quick-access white outline helper
    (function drawHallOfFameOutline(btn) {
        try {
            const s = (btn.scale || 1.0);
            const radius = Math.round((btn.r * 1.0) * 0.7);
            const drawW = btn.r * 2 * s;
            const drawH = btn.r * 2 * s;
            const drawX = btn.x - drawW / 2;
            const drawY = btn.y - drawH / 2;
            ctx.save();
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#FFFFFF";
            roundRect(ctx, drawX, drawY, drawW, drawH, radius, false, true);
            ctx.restore();
        } catch (e) {}
    })(MENU_BUTTONS.halloffame);

    // Add a slightly larger rounded white outline just for the GDDP button to make it pop and appear rounder.
    (function drawGDDPOutline(btn) {
        try {
            const s = (btn.scale || 1.0);
            const radius = Math.round((btn.r * 1.0) * 0.7); // increase corner rounding for a softer look
            const drawW = btn.r * 2 * s;
            const drawH = btn.r * 2 * s;
            const drawX = btn.x - drawW / 2;
            const drawY = btn.y - drawH / 2;

            ctx.save();
            ctx.scale(1,1);
            // White outline with thin stroke to match request; draw over the button area
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#FFFFFF";
            roundRect(ctx, drawX, drawY, drawW, drawH, radius, false, true);
            ctx.restore();
        } catch (e) {
            // silent fallback if something goes wrong
        }
    })(MENU_BUTTONS.gddp);

    // Lists button: draw with a clean white rounded border to match the Online button's rounded look
    (function drawListsBtn(btn, img) {
        const s = (btn.scale || 1.0);
        ctx.save();
        ctx.translate(btn.x, btn.y);
        ctx.scale(s, s);
        ctx.translate(-btn.x, -btn.y);

        const radius = Math.round(btn.r * 0.58); // slightly larger radius for a rounder look
        const drawW = btn.r * 2;
        const drawH = btn.r * 2;
        const drawX = btn.x - drawW / 2;
        const drawY = btn.y - drawH / 2;

        // draw background clipped to rounded rect
        ctx.save();
        ctx.beginPath();
        const r = { tl: radius, tr: radius, br: radius, bl: radius };
        ctx.moveTo(drawX + r.tl, drawY);
        ctx.lineTo(drawX + drawW - r.tr, drawY);
        ctx.quadraticCurveTo(drawX + drawW, drawY, drawX + drawW, drawY + r.tr);
        ctx.lineTo(drawX + drawW, drawY + drawH - r.br);
        ctx.quadraticCurveTo(drawX + drawW, drawY + drawH, drawX + drawW - r.br, drawY + drawH);
        ctx.lineTo(drawX + r.bl, drawY + drawH);
        ctx.quadraticCurveTo(drawX, drawY + drawH, drawX, drawY + drawH - r.bl);
        ctx.lineTo(drawX, drawY + r.tl);
        ctx.quadraticCurveTo(drawX, drawY, drawX + r.tl, drawY);
        ctx.closePath();
        ctx.clip();

        // draw the texture inside clipped rounded rect
        if (img && img.complete && img.naturalWidth > 0) {
            const iw = img.naturalWidth, ih = img.naturalHeight;
            const ar = iw / ih;
            let fitW = drawW, fitH = drawH;
            if (ar > 1) { fitW = drawW; fitH = Math.round(drawW / ar); }
            else { fitH = drawH; fitW = Math.round(drawH * ar); }
            ctx.drawImage(img, btn.x - fitW / 2, btn.y - fitH / 2, fitW, fitH);
        } else {
            // fallback fill if missing
            ctx.fillStyle = btn.color;
            ctx.fillRect(drawX, drawY, drawW, drawH);
        }
        ctx.restore();

        // draw a clean white rounded border (no inner white line)
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FFFFFF';
        roundRect(ctx, drawX, drawY, drawW, drawH, radius, false, true);

        ctx.restore();
    })(MENU_BUTTONS.list, MENU_TEXTURES.list);

    // Discord button uses the preloaded discord texture
    drawTexBtn(MENU_BUTTONS.discord, MENU_TEXTURES.discord);
    drawTexBtn(MENU_BUTTONS.leaderboard, MENU_TEXTURES.leaderboard);
    drawTexBtn(MENU_BUTTONS.settings, MENU_TEXTURES.settings);

    // Add small descriptive labels under the leaderboard and online buttons so users can tell what they do
    ctx.save();
    ctx.font = "12px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillStyle = "white";
    // Slightly below each button's circle (use radius to compute)
    ctx.fillText("ONLINE", MENU_BUTTONS.online.x, MENU_BUTTONS.online.y + MENU_BUTTONS.online.r + 18);
    ctx.fillText("LEADERBOARD", MENU_BUTTONS.leaderboard.x, MENU_BUTTONS.leaderboard.y + MENU_BUTTONS.leaderboard.r + 18);
    ctx.restore();



    // Small promotional message in the bottom-right corner of the main menu
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "12px Segoe UI";
    ctx.fillText("please play my other games", vWidth - 12, vHeight - 12);

    ctx.textAlign = "start"; 
}

function drawOnlineLevels() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const cx = vWidth / 2;
    // defensive: ensure ft is always defined when used later (fixes intermittent ReferenceError)
    let ft = null;

    ctx.fillStyle = "white";
    ctx.font = "bold 42px Segoe UI";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 8;
    ctx.fillText("ONLINE LEVELS", cx, 55);
    ctx.shadowBlur = 0;

    // Header Controls Area
    const headerW = 600, headerH = 40;
    const headerX = cx - headerW / 2;
    const headerY = 75;

    // Search Bar (organized into header)
    const searchW = 320, searchH = 32;
    const searchX = headerX;
    const searchY = headerY;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    roundRect(ctx, searchX, searchY, searchW, searchH, 8, true, false);
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.strokeRect(searchX, searchY, searchW, searchH);
    
    ctx.fillStyle = "#bbb";
    ctx.font = "12px Segoe UI";
    ctx.textAlign = "left";
    const labelX = searchX + 12;
    const labelY = searchY + searchH / 2 + 5;
    if (!onlineSearchQuery || onlineSearchQuery.trim() === "") {
        ctx.fillText("Search levels or paste ID...", labelX, labelY);
    } else {
        ctx.fillStyle = "#fff";
        const short = onlineSearchQuery.length > 30 ? onlineSearchQuery.substring(0, 27) + "..." : onlineSearchQuery;
        ctx.fillText(short, labelX, labelY);
        // clear button
        ctx.fillStyle = "#ff4444";
        const clX = searchX + searchW - 35, clY = searchY + 5, clW = 25, clH = 22;
        roundRect(ctx, clX, clY, clW, clH, 5, true, true);
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText("X", clX + clW/2, clY + clH/2 + 4);
        ctx.textAlign = "left";
    }

    // Rated Toggle (right of search)
    const toggleW = 160, toggleH = 32;
    const toggleX = searchX + searchW + 12;
    const toggleY = headerY;
    ctx.fillStyle = onlineShowRatedOnly ? "rgba(255,215,0,0.85)" : "rgba(50,50,50,0.8)";
    roundRect(ctx, toggleX, toggleY, toggleW, toggleH, 8, true, false);
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.strokeRect(toggleX, toggleY, toggleW, toggleH);
    ctx.fillStyle = onlineShowRatedOnly ? "#000" : "#fff";
    ctx.font = "bold 12px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(onlineShowRatedOnly ? "SHOWING: RATED" : "SHOW ALL", toggleX + toggleW/2, toggleY + toggleH/2 + 5);

    // List Settings
    const listW = 600;
    const listH = Math.max(200, vHeight - 190);
    const listX = cx - listW / 2;
    const baseListY = 120;

    const filteredLevels = sortedOnlineLevels();
    const itemH = 64; // Increased item height for better card look
    const contentH = Math.max(0, filteredLevels.length * itemH);
    const maxScroll = Math.max(0, contentH - listH);
    if (onlineLevelsScroll < 0) onlineLevelsScroll = 0;
    if (onlineLevelsScroll > maxScroll) onlineLevelsScroll = maxScroll;

    const listY = baseListY - onlineLevelsScroll;

    // Clipping region for the list
    ctx.save();
    ctx.beginPath();
    ctx.rect(listX - 10, baseListY, listW + 20, listH);
    ctx.clip();

    const startIdx = onlinePage * ONLINE_PAGE_SIZE;
    const pageLevels = filteredLevels.slice(startIdx, startIdx + ONLINE_PAGE_SIZE);

    for (let i = 0; i < pageLevels.length; i++) {
        const lvl = pageLevels[i];
        const itemY = listY + i * itemH;
        const cardH = itemH - 8;

        if (itemY + cardH < baseListY || itemY > baseListY + listH) continue;

        const rating = levelRatings.find(r => r.level_id === lvl.id);
        
        // Card Background
        ctx.save();
        if (rating) {
            // Choose glow/outline color based on featureType:
            // - mythic -> cyan
            // - legendary -> pink
            // - otherwise (featured/regular) -> gold
            const ft = (rating.featureType && String(rating.featureType).toLowerCase()) || null;
            if (ft === 'mythic') {
                ctx.shadowBlur = 10;
                ctx.shadowColor = "rgba(0,255,255,0.35)";
                ctx.fillStyle = "rgba(6, 30, 36, 0.85)";
                ctx.strokeStyle = "#00FFFF";
            } else if (ft === 'legendary') {
                ctx.shadowBlur = 10;
                ctx.shadowColor = "rgba(246,110,199,0.35)"; // pink glow
                ctx.fillStyle = "rgba(36, 8, 30, 0.85)";
                ctx.strokeStyle = "#FF6EC7";
            } else {
                ctx.shadowBlur = 10;
                ctx.shadowColor = "rgba(255,215,0,0.3)";
                ctx.fillStyle = "rgba(40, 35, 10, 0.85)";
                ctx.strokeStyle = "#FFD700";
            }
            ctx.lineWidth = 2;
        } else {
            ctx.fillStyle = "rgba(0,0,0,0.65)";
            ctx.strokeStyle = "rgba(255,255,255,0.1)";
            ctx.lineWidth = 1;
        }
        roundRect(ctx, listX, itemY, listW, cardH, 10, true, true);
        ctx.restore();

        // Level Info
        ctx.textAlign = "left";
        const diff = rating ? rating.difficulty : (lvl.difficulty || "Normal");
        const icon = DIFF_ICONS[diff];
        let iconGlowSize = (rating ? rating.featureGlow : lvl.featureGlow) || 0;

        if (icon && icon.complete) {
            ctx.save();
            if (iconGlowSize > 0) {
                // choose glow color based on featureType (ft) used in this scope: mythic -> cyan, legendary -> pink, otherwise gold
                if (ft === 'mythic') {
                    ctx.shadowColor = "rgba(0,255,255,0.35)";
                } else if (ft === 'legendary') {
                    ctx.shadowColor = "rgba(246,110,199,0.35)";
                } else {
                    ctx.shadowColor = "#FFD700";
                }
                ctx.shadowBlur = 10 + iconGlowSize * 6;
            }
            ctx.drawImage(icon, listX + 12, itemY + 8, 40, 40);
            ctx.restore();
        }

        ctx.fillStyle = "white";
        ctx.font = "bold 18px Segoe UI";
        ctx.fillText(lvl.name || "Untitled", listX + 65, itemY + 28);
        
        ctx.font = "13px Segoe UI";
        ctx.fillStyle = "#aaa";
        ctx.fillText("by " + (lvl.username || "Unknown"), listX + 65, itemY + 48);

        // Stats on Card
        // Show net likes (likes - dislikes). If negative show thumbs-down and red tint, if positive show thumbs-up and green.
        const likes = onlineLikes.filter(l => l.level_id === lvl.id && l.like === true).length;
        const dislikes = onlineLikes.filter(l => l.level_id === lvl.id && l.like === false).length;
        const net = likes - dislikes;
        ctx.textAlign = "right";
        ctx.font = "bold 14px Segoe UI";
        // Draw icon + count using preloaded images instead of emoji
        const statX = listX + listW - 100;
        const iconSize = 20;
        // compute vertical center of the card for icon placement
        const iconY = itemY + Math.round((cardH - iconSize) / 2);
        if (net > 0) {
            ctx.fillStyle = "#2ECC71";
            if (LIKE_IMG && LIKE_IMG.complete) {
                ctx.drawImage(LIKE_IMG, statX - iconSize - 12, iconY, iconSize, iconSize);
            } else {
                ctx.fillText(`+`, statX - iconSize - 12, itemY + 35);
            }
            ctx.fillStyle = "#2ECC71";
            ctx.fillText(`${net}`, statX + 2, itemY + 35);
        } else if (net < 0) {
            ctx.fillStyle = "#E74C3C";
            if (DISLIKE_IMG && DISLIKE_IMG.complete) {
                ctx.drawImage(DISLIKE_IMG, statX - iconSize - 12, iconY, iconSize, iconSize);
            } else {
                ctx.fillText(`-`, statX - iconSize - 12, itemY + 35);
            }
            ctx.fillStyle = "#E74C3C";
            ctx.fillText(`${Math.abs(net)}`, statX + 2, itemY + 35);
        } else {
            // zero or neutral
            ctx.fillStyle = "#AAAAAA";
            ctx.fillText(`0`, statX, itemY + 35);
        }
        
        if (rating && Number(rating.stars) > 0) {
            ctx.fillStyle = "#FFD700";
            ctx.fillText(`${Number(rating.stars)}⭐`, listX + listW - 160, itemY + 35);
        }

        // Action Button
        const btnW = 80, btnH = 34;
        const btnX = listX + listW - 90, btnY = itemY + (cardH - btnH)/2;
        ctx.fillStyle = "#00FF00";
        roundRect(ctx, btnX, btnY, btnW, btnH, 6, true, false);
        ctx.fillStyle = "black";
        ctx.font = "bold 14px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText("VIEW", btnX + btnW/2, btnY + btnH/2 + 5);
    }
    ctx.restore(); // end clip

    // Pagination (Centered at bottom)
    const pagY = baseListY + listH + 20;
    if (onlinePage > 0) {
        ctx.fillStyle = "#444"; ctx.fillRect(cx - 100, pagY, 60, 34);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(cx - 100, pagY, 60, 34);
        ctx.fillStyle = "white"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "center"; ctx.fillText("<", cx - 70, pagY + 24);
    }
    if (startIdx + ONLINE_PAGE_SIZE < filteredLevels.length) {
        ctx.fillStyle = "#444"; ctx.fillRect(cx + 40, pagY, 60, 34);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(cx + 40, pagY, 60, 34);
        ctx.fillStyle = "white"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "center"; ctx.fillText(">", cx + 70, pagY + 24);
    }
    ctx.fillStyle = "#aaa"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(`PAGE ${onlinePage + 1}`, cx, pagY + 23);

    const btn = ONLINE_LEVELS_BUTTONS.back; 
    ctx.fillStyle = btn.color; 
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8, true, true);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(btn.label, btn.x + btn.w/2, btn.y + 26);
}

function drawProfileModal() {
    if (!isProfileModalOpen || !profileUser) return;
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    const w = Math.min(780, vWidth - 60), h = Math.min(560, vHeight - 80);
    const x = (vWidth - w) / 2, y = (vHeight - h) / 2;
    ctx.save(); ctx.scale(renderScale, renderScale);
    ctx.fillStyle = "rgba(0,0,0,0.96)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "white"; ctx.font = "bold 22px Segoe UI"; ctx.textAlign = "left";
    ctx.fillText(profileUser, x + 24, y + 34);

    // Moderator/Elder badge
    try {
        const badgeSize = 28;
        const badgeX = x + 24 + ctx.measureText(profileUser).width + 12;
        const badgeY = y + 10;
        // Use preloaded images and only draw if ready to avoid broken-state drawImage errors.
        if (isElderUser(profileUser)) {
            if (PRELOAD_ELDER_IMG && PRELOAD_ELDER_IMG.complete && PRELOAD_ELDER_IMG.naturalWidth > 0) {
                ctx.drawImage(PRELOAD_ELDER_IMG, badgeX, badgeY, badgeSize, badgeSize);
            }
        } else if (isModeratorUser(profileUser)) {
            if (PRELOAD_MOD_IMG && PRELOAD_MOD_IMG.complete && PRELOAD_MOD_IMG.naturalWidth > 0) {
                ctx.drawImage(PRELOAD_MOD_IMG, badgeX, badgeY, badgeSize, badgeSize);
            }
        }
    } catch (e) {}

    // Creator points icon + value
    const cpX = x + w - 220, cpY = y + 12;
    // Use preloaded creator-point image reliably
    if (PRELOAD_CREATORPOINT_IMG && PRELOAD_CREATORPOINT_IMG.complete && PRELOAD_CREATORPOINT_IMG.naturalWidth > 0) {
        ctx.drawImage(PRELOAD_CREATORPOINT_IMG, cpX, cpY, 40, 40);
    }

    // Gather stats (ensure fallback values)
    const stats = profileStatsCache[profileUser] || { demons:0, stars:0, orbs:0, coins:0, created:0, creatorPoints:0 };
    const starsVal = Number(stats.stars || 0);
    const orbsVal = Number(stats.orbs || 0);
    const coinsVal = Number(stats.coins || 0);
    const demonsVal = Number(stats.demons || 0);
    const creatorPointsVal = Number(stats.creatorPoints || 0);

    ctx.fillStyle = "#FFD700"; ctx.font = "bold 16px Segoe UI";
    ctx.fillText("Creator Points: " + (creatorPointsVal || 0), cpX + 48, cpY + 24);

    // Stats block (expanded)
    const sx = x + 24, sy = y + 70;
    ctx.fillStyle = "#fff"; ctx.font = "14px Segoe UI";
    ctx.fillText("Stars: " + starsVal, sx, sy);
    ctx.fillText("Orbs: " + orbsVal, sx, sy + 22);
    ctx.fillText("Coins: " + coinsVal, sx + 220, sy);

    // Draw Creatorpoint icon next to Demons stat (fallback to text if image not ready)
    try {
        const demonsX = sx + 220;
        const demonsY = sy + 22;
        const cpIconSize = 16;
        const cpIconX = demonsX - 22; // position icon slightly left of the Demons text
        const cpIconY = demonsY - cpIconSize + 2;
        const cpImgLocal = new Image();
        cpImgLocal.crossOrigin = "anonymous";
        cpImgLocal.src = '/Creatorpoint.png';
        if (cpImgLocal.complete && cpImgLocal.naturalWidth > 0) {
            ctx.drawImage(cpImgLocal, cpIconX, cpIconY, cpIconSize, cpIconSize);
        } else {
            // If not yet loaded, draw from global preloaded asset if available
            if (typeof Creatorpoint !== 'undefined' && Creatorpoint && Creatorpoint.complete && Creatorpoint.naturalWidth > 0) {
                ctx.drawImage(Creatorpoint, cpIconX, cpIconY, cpIconSize, cpIconSize);
            } else {
                // fallback small square marker
                ctx.fillStyle = "#FFD700";
                ctx.fillRect(cpIconX, cpIconY, cpIconSize, cpIconSize);
            }
        }
    } catch (e) {
        // ignore and proceed to drawing text
    }
    ctx.fillStyle = "#fff";
    ctx.fillText("Demons: " + demonsVal, sx + 220, sy + 22);

    ctx.fillText("Levels Created: " + (stats.created || 0), sx, sy + 44);

    // Compute global star rank
    let globalRank = "N/A";
    try {
        const uniq = (globalStats || []).filter(s => s && typeof s.stars === 'number');
        const sorted = uniq.slice().sort((a,b) => (b.stars||0) - (a.stars||0));
        const idx = sorted.findIndex(r => r.username === profileUser);
        if (idx >= 0) globalRank = "#" + (idx + 1);
    } catch (e) { globalRank = "N/A"; }
    ctx.fillStyle = "#00FFFF"; ctx.font = "bold 13px Segoe UI"; ctx.fillText("Global Stars Rank: " + globalRank, sx, sy + 72);

    // Equipped icons display area
    ctx.fillStyle = "#fff"; ctx.font = "bold 16px Segoe UI"; ctx.fillText("Equipped:", sx + 380, sy);
    const eqX = sx + 380, eqY = sy + 18, iconSize = 44;
    try {
        // derive equipped IDs from profile's saved appearance if present (fallback to 0)
        let eqCube = 0, eqShip = 0, eqBall = 0, eqUfo = 0, eqWave = 0, eqSwing = 0;
        if (profileUser && profileUser === (currentUser && currentUser.username)) {
            // show current user's equipped items
            eqCube = playerSkin; eqShip = playerShipSkin; eqBall = playerBallSkin; eqUfo = playerUfoSkin; eqWave = playerWaveSkin; eqSwing = playerSwingSkin;
        } else {
            // Attempt to read saved appearance for the profile if stored locally (fallback to zeros)
            try {
                const raw = localStorage.getItem('gd_selected_appearance_v1');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    eqCube = typeof parsed.playerSkin === 'number' ? parsed.playerSkin : eqCube;
                    eqShip = typeof parsed.playerShipSkin === 'number' ? parsed.playerShipSkin : eqShip;
                    eqBall = typeof parsed.playerBallSkin === 'number' ? parsed.playerBallSkin : eqBall;
                    eqUfo = typeof parsed.playerUfoSkin === 'number' ? parsed.playerUfoSkin : eqUfo;
                    eqWave = typeof parsed.playerWaveSkin === 'number' ? parsed.playerWaveSkin : eqWave;
                    eqSwing = typeof parsed.playerSwingSkin === 'number' ? parsed.playerSwingSkin : eqSwing;
                }
            } catch(e){}
        }

        const drawEquip = (type, id, xPos, yPos) => {
            // choose appropriate icon set
            if (type === 'cube') {
                const img = (Array.isArray(CUBE_ICONS) && CUBE_ICONS[id]) ? CUBE_ICONS[id] : null;
                if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, xPos, yPos, iconSize, iconSize);
                else {
                    ctx.fillStyle = "#666"; ctx.fillRect(xPos, yPos, iconSize, iconSize);
                    ctx.fillStyle = "#fff"; ctx.font = "10px Segoe UI"; ctx.fillText("CUBE", xPos + iconSize/2, yPos + iconSize/2 + 4);
                }
            } else if (type === 'ship') {
                const img = (typeof SHIP_ICON !== 'undefined' && SHIP_ICON.complete) ? SHIP_ICON : null;
                if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, xPos, yPos, iconSize, iconSize);
                else { ctx.fillStyle="#666"; ctx.fillRect(xPos,yPos,iconSize,iconSize); ctx.fillStyle="#fff"; ctx.fillText("SHIP", xPos + iconSize/2, yPos + iconSize/2 + 4); }
            } else if (type === 'ball') {
                const img = (Array.isArray(BALL_ICONS) && BALL_ICONS[id]) ? BALL_ICONS[id] : null;
                if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, xPos, yPos, iconSize, iconSize);
                else { ctx.fillStyle="#666"; ctx.fillRect(xPos,yPos,iconSize,iconSize); ctx.fillStyle="#fff"; ctx.fillText("BALL", xPos + iconSize/2, yPos + iconSize/2 + 4); }
            } else if (type === 'ufo') {
                const img = (Array.isArray(UFO_ICONS) && UFO_ICONS[id]) ? UFO_ICONS[id] : UFO_ICON;
                if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, xPos, yPos, iconSize, iconSize);
                else { ctx.fillStyle="#666"; ctx.fillRect(xPos,yPos,iconSize,iconSize); ctx.fillStyle="#fff"; ctx.fillText("UFO", xPos + iconSize/2, yPos + iconSize/2 + 4); }
            } else if (type === 'wave') {
                const img = (Array.isArray(WAVE_ICONS) && WAVE_ICONS[id]) ? WAVE_ICONS[id] : null;
                if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, xPos, yPos, iconSize, iconSize);
                else { ctx.fillStyle="#666"; ctx.fillRect(xPos,yPos,iconSize,iconSize); ctx.fillStyle="#fff"; ctx.fillText("WAVE", xPos + iconSize/2, yPos + iconSize/2 + 4); }
            } else if (type === 'swing') {
                const img = (Array.isArray(SWING_ICONS) && SWING_ICONS[id]) ? SWING_ICONS[id] : null;
                if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, xPos, yPos, iconSize, iconSize);
                else { ctx.fillStyle="#666"; ctx.fillRect(xPos,yPos,iconSize,iconSize); ctx.fillStyle="#fff"; ctx.fillText("SWNG", xPos + iconSize/2, yPos + iconSize/2 + 4); }
            }
            // border
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(xPos, yPos, iconSize, iconSize);
        };

        drawEquip('cube', eqCube, eqX, eqY);
        drawEquip('ship', eqShip, eqX + (iconSize + 8), eqY);
        drawEquip('ball', eqBall, eqX + (iconSize + 8) * 2, eqY);
        drawEquip('ufo', eqUfo, eqX, eqY + iconSize + 8);
        drawEquip('wave', eqWave, eqX + (iconSize + 8), eqY + iconSize + 8);
        drawEquip('swing', eqSwing, eqX + (iconSize + 8) * 2, eqY + iconSize + 8);

        ctx.fillStyle = "#aaa"; ctx.font = "12px Segoe UI"; ctx.fillText("Equipped icons (cube/ship/ball/ufo/wave/swing)", eqX, eqY + iconSize*2 + 26);
    } catch(e){}

    // Description area (editable only for own profile)
    const descX = sx, descY = sy + 100, descW = w - 48, descH = 88;
    ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fillRect(descX, descY, descW, descH);
    ctx.strokeStyle = "#444"; ctx.strokeRect(descX, descY, descW, descH);
    ctx.fillStyle = "#ccc"; ctx.font = "13px Segoe UI";
    const descText = profileDescription || (profileUser === (currentUser && currentUser.username) ? "Click to add a short description about yourself." : "No description.");
    const lines = wrapText(descText, descW - 12, ctx);
    for (let i=0;i<Math.min(lines.length,6);i++) ctx.fillText(lines[i], descX + 6, descY + 20 + i*16);

    // "See Levels" list (show up to 6)
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI";
    ctx.fillText("Published Levels", sx, descY + descH + 34);
    const listX = sx, listY = descY + descH + 56;
    ctx.font = "13px Segoe UI"; ctx.fillStyle = "#ddd";
    const list = profilePublishedLevels || [];
    for (let i=0;i<Math.min(6, list.length); i++) {
        const lv = list[i];
        const ly = listY + i * 36;
        ctx.fillStyle = "rgba(255,255,255,0.04)";
        ctx.fillRect(listX, ly - 14, descW - 120, 32);
        ctx.fillStyle = "#fff"; ctx.fillText((lv.name || "Untitled").substring(0,36), listX + 6, ly + 8);
        // play button
        const bx = x + w - 98, by = ly - 14, bw = 80, bh = 28;
        ctx.fillStyle = "#00FF00"; ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = "#000"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("PLAY", bx + bw/2, by + 18);
        if (!ctx._profileLevelAreas) ctx._profileLevelAreas = [];
        ctx._profileLevelAreas[i] = { x: bx, y: by, w: bw, h: bh, level: lv };
    }

    // Edit description shown only to profile owner
    if (currentUser && currentUser.username === profileUser) {
        const editX = x + w - 260, editY = y + h - 64, editW = 120, editH = 40;
        ctx.fillStyle = "#2E8B57"; ctx.fillRect(editX, editY, editW, editH);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(editX, editY, editW, editH);
        ctx.fillStyle = "#fff"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("EDIT DESCRIPTION", editX + editW/2, editY + 26);
        ctx._profileEditArea = { x: editX, y: editY, w: editW, h: editH };
    } else {
        ctx._profileEditArea = null;
    }

    // Promote button: visible to moderators/owners
    try {
        const canPromote = currentUser && isModeratorUser(currentUser.username);
        if (canPromote) {
            const promoteX = x + w - 140, promoteY = y + h - 64, promoteW = 120, promoteH = 40;
            ctx.fillStyle = "#FFD700"; ctx.fillRect(promoteX, promoteY, promoteW, promoteH);
            ctx.strokeStyle = "#fff"; ctx.strokeRect(promoteX, promoteY, promoteW, promoteH);
            ctx.fillStyle = "#000"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("PROMOTE MOD", promoteX + promoteW/2, promoteY + 26);
            ctx._profilePromoteArea = { x: promoteX, y: promoteY, w: promoteW, h: promoteH };
        } else {
            ctx._profilePromoteArea = null;
        }
    } catch (e) { ctx._profilePromoteArea = null; }

    // Close button
    const cbX = x + w - 40, cbY = y + 12, cbW = 28, cbH = 28;
    ctx.fillStyle = "#ff4444"; ctx.fillRect(cbX, cbY, cbW, cbH);
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px Arial"; ctx.fillText("X", cbX + cbW/2 - 1, cbY + 19);

    // persist hit areas for input handling
    ctx._profileClose = { x: cbX, y: cbY, w: cbW, h: cbH };
    ctx._profileDescArea = { x: descX, y: descY, w: descW, h: descH };

    ctx.restore();
}

function wrapText(text, maxWidth, ctx) {
    const words = (text || "").split(' ');
    const lines = [];
    let line = "";
    for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + " ";
        const metrics = ctx.measureText(testLine);
        const testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
            lines.push(line.trim());
            line = words[n] + " ";
        } else {
            line = testLine;
        }
    }
    lines.push(line.trim());
    return lines;
}

function drawLevelLeaderboard() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    const lvlName = selectedOnlineLevel ? (selectedOnlineLevel.name || "Untitled") : "Level";

    const listX = (vWidth - 400) / 2;
    const listY = 100;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(listX - 10, listY - 10, 420, 300);
    ctx.strokeStyle = "#FFD700"; ctx.lineWidth = 2; ctx.strokeRect(listX - 10, listY - 10, 420, 300);

    const levelId = selectedOnlineLevel ? selectedOnlineLevel.id : null;
    if (levelId) {
        // get unique users for this level with max progress
        const progressMap = {};
        allLevelProgress.filter(p => p.level_id === levelId).forEach(p => {
            if (!progressMap[p.username] || p.progress > progressMap[p.username]) {
                progressMap[p.username] = p.progress;
            }
        });

        const sorted = Object.entries(progressMap).sort((a,b) => b[1] - a[1]).slice(0, 10);

        sorted.forEach(([user, prog], i) => {
            const y = listY + i * 28;
            ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.05)" : "transparent";
            ctx.fillRect(listX, y, 400, 28);
            ctx.fillStyle = "white"; ctx.font = "14px Segoe UI"; ctx.textAlign = "left";
            ctx.fillText(`${i+1}. ${user}`, listX + 10, y + 19);
            ctx.textAlign = "right";
            ctx.fillText(`${Math.floor(prog * 100)}%`, listX + 390, y + 19);
        });

        if (sorted.length === 0) {
            ctx.fillStyle = "#aaa"; ctx.textAlign = "center"; ctx.font = "16px Segoe UI"; ctx.fillText("No progress recorded yet.", vWidth/2, listY + 150);
        }
    }

    // Back button
    ctx.fillStyle = "#444"; ctx.fillRect(20, 20, 80, 40);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(20, 20, 80, 40);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("BACK", 60, 46);
    ctx.textAlign = "start";
}

function drawLevelComments() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    const lvlName = selectedOnlineLevel ? (selectedOnlineLevel.name || "Untitled") : "Level";
    
    ctx.fillStyle = "white"; ctx.font = "bold 32px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(lvlName.toUpperCase() + " COMMENTS", vWidth/2, 60);

    const listX = (vWidth - 440) / 2;
    const listY = 100;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(listX - 10, listY - 10, 460, 280);
    ctx.strokeStyle = "#00BFFF"; ctx.lineWidth = 2; ctx.strokeRect(listX - 10, listY - 10, 460, 280);

    const levelId = selectedOnlineLevel ? selectedOnlineLevel.id : null;
    if (levelId) {
        const comments = allComments.filter(c => c.level_id === levelId).sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 8);

        comments.forEach((c, i) => {
            const y = listY + i * 34;
            ctx.fillStyle = "rgba(255,255,255,0.04)";
            ctx.fillRect(listX, y, 440, 32);
            ctx.fillStyle = "cyan"; ctx.font = "bold 11px Segoe UI"; ctx.textAlign = "left";
            // Append (Owner) tag when comment carries is_owner flag
            const authorLabel = c.username + (c.is_owner ? " (Owner)" : "");
            ctx.fillText(authorLabel + ":", listX + 5, y + 12);
            ctx.fillStyle = "white"; ctx.font = "13px Segoe UI";
            let msg = c.message || "";
            if (msg.length > 55) msg = msg.substring(0, 52) + "...";
            ctx.fillText(msg, listX + 10, y + 26);
        });

        if (comments.length === 0) {
            ctx.fillStyle = "#aaa"; ctx.textAlign = "center"; ctx.font = "16px Segoe UI"; ctx.fillText("No comments yet.", vWidth/2, listY + 140);
        }
    }

    // Post Comment Button
    const pW = 160, pH = 40;
    const pX = vWidth/2 - pW/2, pY = listY + 290;
    ctx.fillStyle = "#00FF00"; ctx.fillRect(pX, pY, pW, pH);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(pX, pY, pW, pH);
    ctx.fillStyle = "black"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("ADD COMMENT", vWidth/2, pY + 26);

    // Back button
    ctx.fillStyle = "#444"; ctx.fillRect(20, 20, 80, 40);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(20, 20, 80, 40);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("BACK", 60, 46);
    ctx.textAlign = "start";
}

function drawLevelDetails() {
    drawBackground(menuScrollX, 0, false);
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const cx = vWidth / 2;

    let name = "Untitled";
    let creator = "Unknown";
    let bestProgress = 0;

    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
        const lvl = selectedOnlineLevel;
        name = lvl.name || "Untitled";
        creator = lvl.username || "Unknown";
        bestProgress = getLevelProgress(lvl.id);
    } else if (selectedLevelIndex >= 0) {
        name = MAIN_LEVEL_NAMES[selectedLevelIndex] || "Level " + (selectedLevelIndex + 1);
        // Show "By <you>" when the current user is the owner (game creator or agreed owner candidate)
        try {
            if (currentUser && (currentUser.username === GAME_CREATOR || (currentUser.username === OWNER_CANDIDATE && ownerAgreed))) {
                creator = currentUser.username;
            } else {
                creator = "Mikosoca";
            }
        } catch (e) {
            creator = "Mikosoca";
        }
        bestProgress = getMainLevelProgress(selectedLevelIndex);
    }

    // Main Content Panel
    const panelW = 640, panelH = 340;
    const panelX = cx - panelW / 2;
    const panelY = (vHeight - panelH) / 2 + 10;

    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.shadowBlur = 25;
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    roundRect(ctx, panelX, panelY, panelW, panelH, 15, true, false);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    roundRect(ctx, panelX, panelY, panelW, panelH, 15, false, true);

    // Header Area inside panel
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    roundRect(ctx, panelX + 5, panelY + 5, panelW - 10, 65, 10, true, false);
    
    ctx.fillStyle = "white";
    ctx.font = "bold 34px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(name.toUpperCase(), cx, panelY + 44);
    
    ctx.font = "bold 15px Segoe UI";
    // If the creator is the current logged-in user, draw their name in red; otherwise use cyan
    const isCreatorMe = (typeof currentUser === 'object' && currentUser && currentUser.username === creator);
    ctx.fillStyle = isCreatorMe ? "#FF0000" : "#00FFFF";
    // draw creator as a clickable area; store area coords for input handling
    const creatorText = "BY " + creator.toUpperCase();
    ctx.fillText(creatorText, cx, panelY + 62);
    // draw moderator/elder badge next to creator name if they are moderator/elder
    try {
        const metrics = ctx.measureText(creatorText);
        const textW = metrics.width;
        const textH = 18;
        const pad = 8;
        LEVEL_DETAILS_BUTTONS.profile = { x: cx - textW/2 - pad, y: panelY + 62 - textH - pad/2, w: textW + pad*2, h: textH + pad, username: creator };
        // underline to indicate interactivity (use same color as text for clarity)
        ctx.strokeStyle = isCreatorMe ? "#FF4444" : "#00FFFF";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - textW/2 + 6, panelY + 66);
        ctx.lineTo(cx + textW/2 - 6, panelY + 66);
        ctx.stroke();

        // draw mod / elder icons if the creator is a moderator/elder
        const badgeSize = 20;
        const badgeX = cx + textW/2 - 6 + 8; // right after the underline
        const badgeY = panelY + 62 - textH - pad/2 + 4;

        if (isElderUser(creator)) {
            const elderImg = new Image();
            elderImg.crossOrigin = "anonymous";
            elderImg.src = '/eldermoderator.png';
            if (elderImg.complete && elderImg.naturalWidth > 0) {
                ctx.drawImage(elderImg, badgeX, badgeY, badgeSize, badgeSize);
            } else {
                elderImg.onload = () => { try { ctx.drawImage(elderImg, badgeX, badgeY, badgeSize, badgeSize); } catch(e){} };
            }
        } else if (isModeratorUser(creator)) {
            const modImg = new Image();
            modImg.crossOrigin = "anonymous";
            modImg.src = '/moderator.png';
            if (modImg.complete && modImg.naturalWidth > 0) {
                ctx.drawImage(modImg, badgeX, badgeY, badgeSize, badgeSize);
            } else {
                modImg.onload = () => { try { ctx.drawImage(modImg, badgeX, badgeY, badgeSize, badgeSize); } catch(e){} };
            }
        }
    } catch (e) {
        // ignore measurement failures
    }

    // Rating / Difficulty Info
    const rating = (selectedLevelIndex === -2 && selectedOnlineLevel)
        ? levelRatings.find(r => r.level_id === selectedOnlineLevel.id)
        : (typeof MAIN_LEVEL_RATINGS !== 'undefined' && MAIN_LEVEL_RATINGS[selectedLevelIndex] ? MAIN_LEVEL_RATINGS[selectedLevelIndex] : null);
    
    let diff = "Normal";
    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
        diff = rating ? rating.difficulty : (selectedOnlineLevel.difficulty || "Normal");
    } else if (selectedLevelIndex >= 0) {
        const mainDiffs = ["Easy", "Normal", "Hard", "Harder", "Insane", "Easy Demon", "Medium Demon", "Hard Demon", "Insane Demon"];
        diff = mainDiffs[selectedLevelIndex] || "Normal";
    }

    const icon = DIFF_ICONS[diff];
    // determine feature type (normalize to lowercase) before using it so it's safe to reference
    const featureType = (rating && rating.featureType) ? String(rating.featureType).toLowerCase() : ((selectedOnlineLevel && selectedOnlineLevel.featureType) ? String(selectedOnlineLevel.featureType).toLowerCase() : null);
    const featGlow = (rating ? rating.featureGlow : (selectedOnlineLevel ? selectedOnlineLevel.featureGlow : 0)) || 0;

    const iconX = panelX + 50, iconY = panelY + 105;
    // Only apply yellow shadow when it's a non-mythic feature glow; mythic uses cyan instead.
    if (icon && icon.complete) {
        ctx.save();
        if (featGlow > 0 && featureType !== 'mythic') {
            ctx.shadowColor = "#FFD700";
            ctx.shadowBlur = 10 + featGlow * 6;
        } else if (featGlow > 0 && featureType === 'mythic') {
            // mythic: prefer cyan glow instead of yellow
            ctx.shadowColor = "#00FFFF";
            ctx.shadowBlur = 10 + featGlow * 6;
        }
        ctx.drawImage(icon, iconX - 35, iconY - 25, 70, 70);
        ctx.restore();
    }

    ctx.textAlign = "left";
    // Determine explicit feature type (may be stored on rating or on the level object)
    // Choose glow/text color based on feature type: mythic -> cyan, featured -> gold, otherwise default white
    // Legend: mythic -> cyan, legendary -> pink, featured -> yellow, otherwise white
    const featColor = (featureType === 'mythic') ? '#00FFFF' : ((featureType === 'legendary') ? '#FF6EC7' : ((featGlow > 0) ? '#FFD700' : '#fff'));

    ctx.fillStyle = featColor;
    ctx.font = "bold 18px Segoe UI";
    ctx.fillText(diff.toUpperCase(), iconX + 45, iconY + 5);

    if (rating && typeof rating.stars === 'number' && rating.stars > 0) {
        ctx.font = "14px Segoe UI";
        // Label varies depending on feature type
        if (featureType === 'mythic') {
            ctx.fillStyle = '#00FFFF';
            ctx.fillText(`${rating.stars} ⭐ MYTHIC`, iconX + 45, iconY + 22);
        } else if (featGlow > 0) {
            ctx.fillStyle = '#FFD700';
            ctx.fillText(`${rating.stars} ⭐ FEATURED`, iconX + 45, iconY + 22);
        } else {
            ctx.fillStyle = '#FFD700';
            ctx.fillText(`${rating.stars} ⭐`, iconX + 45, iconY + 22);
        }
    }

    // Play Section (Center-Right)
    const pBtn = LEVEL_DETAILS_BUTTONS.play;
    pBtn.w = 140; pBtn.h = 140;
    pBtn.x = cx - pBtn.w/2 + 60;
    pBtn.y = panelY + 95;

    const playImg = MENU_TEXTURES.play;
    ctx.save();
    ctx.fillStyle = "rgba(0,255,0,0.15)";
    ctx.beginPath(); ctx.arc(pBtn.x + pBtn.w/2, pBtn.y + pBtn.h/2, 75, 0, Math.PI*2); ctx.fill();
    if (playImg && playImg.complete) {
        ctx.drawImage(playImg, pBtn.x, pBtn.y, pBtn.w, pBtn.h);
    } else {
        ctx.fillStyle = "#00FF00";
        ctx.beginPath(); ctx.arc(pBtn.x + pBtn.w/2, pBtn.y + pBtn.h/2, 60, 0, Math.PI*2); ctx.fill();
    }
    ctx.restore();

    // Side Buttons (Leaderboard / Comments)
    const sideX = panelX + panelW - 165;
    const sideY = panelY + 95;
    const sideW = 145, sideH = 42;

    const drawSideBtn = (btn, label, y, col) => {
        btn.x = sideX; btn.y = y; btn.w = sideW; btn.h = sideH;
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8, true, false);
        ctx.strokeStyle = col; ctx.lineWidth = 2;
        roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8, false, true);
        ctx.fillStyle = "white"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText(label, btn.x + btn.w/2, btn.y + 26);
    };

    drawSideBtn(LEVEL_DETAILS_BUTTONS.leaderboard, "LEADERBOARD", sideY, "#FFD700");
    drawSideBtn(LEVEL_DETAILS_BUTTONS.comments, "COMMENTS", sideY + 55, "#00BFFF");

    // Show RATE button to the game creator OR any authorized moderator/owner
    try {
        const canRate = currentUser && isModeratorUser(currentUser.username);
        if (selectedLevelIndex === -2 && selectedOnlineLevel && canRate) {
            drawSideBtn(LEVEL_DETAILS_BUTTONS.rate, "RATE LEVEL", sideY + 110, "#00FF00");
        }

        // Show DELETE button for ONLINE levels (mods/owners) and for MAIN levels (owner only)
        // ONLINE levels: moderators/elder/owner may delete
        if (selectedLevelIndex === -2 && selectedOnlineLevel && canRate) {
            // Delete button (moderator/elder/owner)
            const delY = sideY + 170;
            LEVEL_DETAILS_BUTTONS.delete = { x: sideX, y: delY, w: sideW, h: sideH };
            ctx.fillStyle = "#FF4444";
            roundRect(ctx, sideX, delY, sideW, sideH, 8, true, false);
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
            roundRect(ctx, sideX, delY, sideW, sideH, 8, false, true);
            ctx.fillStyle = "white"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("DELETE LEVEL", sideX + sideW/2, delY + 26);

            // Owner-only quick actions: UNRATE and UNFEATURE (set to NA)
            // Place them below the DELETE button with extra spacing so they don't overlap nearby controls.
            const ownerBtnH = 38;
            const ownerGap = 12;
            // Position quick actions below the delete button (delY defined above)
            const ownerY = (typeof delY === 'number') ? (delY + sideH + ownerGap) : (sideY + 230);

            // Unrate button (prominent gold)
            LEVEL_DETAILS_BUTTONS.unrate_quick = { x: sideX, y: ownerY, w: sideW, h: ownerBtnH };
            ctx.fillStyle = "#FFD700";
            roundRect(ctx, sideX, ownerY, sideW, ownerBtnH, 8, true, false);
            ctx.strokeStyle = "#222"; ctx.lineWidth = 1.5;
            roundRect(ctx, sideX, ownerY, sideW, ownerBtnH, 8, false, true);
            ctx.fillStyle = "#000"; ctx.font = "bold 13px Segoe UI";
            ctx.fillText("UNRATE", sideX + sideW/2, ownerY + Math.round(ownerBtnH/2) + 4);

            // Unfeature / Set to NA button (gray) directly below Unrate
            LEVEL_DETAILS_BUTTONS.unfeature_quick = { x: sideX, y: ownerY + ownerBtnH + ownerGap, w: sideW, h: ownerBtnH };
            ctx.fillStyle = "#444";
            roundRect(ctx, sideX, ownerY + ownerBtnH + ownerGap, sideW, ownerBtnH, 8, true, false);
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
            roundRect(ctx, sideX, ownerY + ownerBtnH + ownerGap, sideW, ownerBtnH, 8, false, true);
            ctx.fillStyle = "#fff"; ctx.font = "bold 13px Segoe UI";
            ctx.fillText("UNFEATURE (SET NA)", sideX + sideW/2, ownerY + ownerBtnH + ownerGap + Math.round(ownerBtnH/2) + 4);
        }

        // MAIN levels (selectedLevelIndex >= 0) can be deleted by the owner (GAME_CREATOR or OWNER_CANDIDATE who agreed).
        if (selectedLevelIndex >= 0) {
            const requester = currentUser ? currentUser.username : null;
            const isOwner = requester === GAME_CREATOR || (requester === OWNER_CANDIDATE && ownerAgreed);
            if (isOwner) {
                // place a delete button in the same side area for consistency
                const delYMain = sideY + 170;
                LEVEL_DETAILS_BUTTONS.delete = { x: sideX, y: delYMain, w: sideW, h: sideH };
                ctx.fillStyle = "#FF4444";
                roundRect(ctx, sideX, delYMain, sideW, sideH, 8, true, false);
                ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
                roundRect(ctx, sideX, delYMain, sideW, sideH, 8, false, true);
                ctx.fillStyle = "white"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
                ctx.fillText("DELETE MAIN", sideX + sideW/2, delYMain + 26);
            }
        }
    } catch (e) {
        // fail gracefully if permission helpers unavailable
    }

    // Bottom Stats (Likes / ID)
    const footerY = panelY + panelH - 85;
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(panelX + 15, footerY, panelW - 30, 70);
    
    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
        const likes = onlineLikes.filter(l => l.level_id === selectedOnlineLevel.id && l.like === true).length;
        const dislikes = onlineLikes.filter(l => l.level_id === selectedOnlineLevel.id && l.like === false).length;
        
        const lw = 50, lh = 36;
        const lx = panelX + 30, ly = footerY + 17;
        LEVEL_DETAILS_BUTTONS.like = { x: lx, y: ly, w: lw, h: lh };
        LEVEL_DETAILS_BUTTONS.dislike = { x: lx + 65, y: ly, w: lw, h: lh };

        // compute vertical centering for the icons inside the footer buttons
        const iconSize = 20;
        const iconYFooter = ly + Math.round((lh - iconSize) / 2);

        ctx.textAlign = "center"; ctx.font = "bold 15px Segoe UI";
        // Like button
        ctx.fillStyle = "#2ECC71"; roundRect(ctx, lx, ly, lw, lh, 6, true, true);
        if (LIKE_IMG && LIKE_IMG.complete) {
            ctx.drawImage(LIKE_IMG, lx + (lw - iconSize)/2, iconYFooter, iconSize, iconSize);
        } else {
            ctx.fillStyle = "black"; ctx.fillText("👍", lx + lw/2, ly + 24);
        }
        ctx.fillStyle = "white"; ctx.fillText(likes, lx + lw/2, ly + 50);

        // Dislike button
        ctx.fillStyle = "#E74C3C"; roundRect(ctx, lx + 65, ly, lw, lh, 6, true, true);
        if (DISLIKE_IMG && DISLIKE_IMG.complete) {
            ctx.drawImage(DISLIKE_IMG, lx + 65 + (lw - iconSize)/2, iconYFooter, iconSize, iconSize);
        } else {
            ctx.fillStyle = "black"; ctx.fillText("👎", lx + 65 + lw/2, ly + 24);
        }
        ctx.fillStyle = "white"; ctx.fillText(dislikes, lx + 65 + lw/2, ly + 50);

        // ID Section
        ctx.textAlign = "right";
        ctx.fillStyle = "#888"; ctx.font = "11px Segoe UI";
        const idStr = `ID: ${selectedOnlineLevel.id}`;
        ctx.fillText(idStr, panelX + panelW - 85, footerY + 30);
        
        const cb = LEVEL_DETAILS_BUTTONS.copy;
        cb.x = panelX + panelW - 75; cb.y = footerY + 12; cb.w = 55; cb.h = 24;
        ctx.fillStyle = "#333"; roundRect(ctx, cb.x, cb.y, cb.w, cb.h, 5, true, true);
        ctx.fillStyle = "white"; ctx.font = "bold 10px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("COPY", cb.x + cb.w/2, cb.y + 16);
    }

    // Progress Bar (Lower Center)
    const barW = 340, barH = 14;
    const barX = cx - barW / 2 - 20;
    const barY = footerY + 35;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    roundRect(ctx, barX, barY, barW, barH, 5, true, false);
    ctx.fillStyle = "#00FFFF";
    roundRect(ctx, barX + 2, barY + 2, Math.max(0, (barW - 4) * bestProgress), barH - 4, 3, true, false);
    ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
    roundRect(ctx, barX, barY, barW, barH, 5, false, true);
    
    ctx.fillStyle = "white"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(`BEST: ${Math.floor(bestProgress * 100)}%`, barX + barW / 2, barY - 6);

    // Global Back Button
    const backBtn = LEVEL_DETAILS_BUTTONS.back;
    backBtn.x = 25; backBtn.y = 25; backBtn.w = 90; backBtn.h = 42;
    ctx.fillStyle = "#444"; roundRect(ctx, backBtn.x, backBtn.y, backBtn.w, backBtn.h, 8, true, true);
    ctx.strokeStyle = "#fff"; roundRect(ctx, backBtn.x, backBtn.y, backBtn.w, backBtn.h, 8, false, true);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("BACK", backBtn.x + backBtn.w/2, backBtn.y + 27);
    
    // Rating Modal
    if (isRatingModalOpen) {
        ctx.fillStyle = "rgba(0,0,0,0.85)"; ctx.fillRect(0, 0, vWidth, vHeight);
        const rw = 340, rh = 320, rx = (vWidth - rw) / 2, ry = (vHeight - rh) / 2;
        ctx.fillStyle = "#222"; ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = "#FFD700"; ctx.lineWidth = 3; ctx.strokeRect(rx, ry, rw, rh);
        ctx.fillStyle = "white"; ctx.font = "bold 20px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("RATE LEVEL", vWidth/2, ry + 40);
        ctx.fillStyle = "#333"; ctx.fillRect(rx + 20, ry + 80, rw - 40, 40);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(rx + 20, ry + 80, rw - 40, 40);
        ctx.fillStyle = "white"; ctx.fillText("Difficulty: " + ratingDifficulty, vWidth/2, ry + 106);
        ctx.fillStyle = "#333"; ctx.fillRect(rx + 20, ry + 140, rw - 40, 40);
        ctx.strokeRect(rx + 20, ry + 140, rw - 40, 40);
        ctx.fillStyle = "white"; ctx.fillText("Stars: " + ratingStars, vWidth/2, ry + 166);
        ctx.fillStyle = "#ccc"; ctx.font = "bold 13px Segoe UI"; ctx.fillText("Feature Glow:", rx + 80, ry + 175);
        const featureY = ry + 190; const featureW = 46; const featureH = 34; const gap = 8; const startX = rx + 20;
        for (let i = 1; i <= 5; i++) {
            const bx = startX + (i - 1) * (featureW + gap); const active = (ratingFeatureSize === i);
            ctx.fillStyle = active ? "#FFD700" : "#333"; roundRect(ctx, bx, featureY, featureW, featureH, 6, true, true);
            const cx = bx + featureW/2; const cy = featureY + featureH/2; const gSize = 4 + i * 2;
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(cx, cy, gSize + 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
            ctx.fillStyle = active ? "#000" : "#fff"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center"; ctx.fillText(String(i), cx, cy + 6);
        }
        ctx.fillStyle = "#00FF00"; ctx.fillRect(rx + 20, ry + 240, 110, 40); ctx.fillStyle = "black"; ctx.fillText("SAVE", rx + 75, ry + 266);
        ctx.fillStyle = "#FFD700"; ctx.fillRect(rx + 140, ry + 240, 100, 40); ctx.fillStyle = "black"; ctx.fillText("UNRATE", rx + 190, ry + 266);
        ctx.fillStyle = "#444"; ctx.fillRect(rx + 250, ry + 240, 110, 40); ctx.fillStyle = "white"; ctx.fillText("CANCEL", rx + 305, ry + 266);
    }
    ctx.textAlign = "start";
}

function drawSettingsMenu() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const cx = vWidth / 2;

    ctx.fillStyle = "white";
    ctx.font = "bold 42px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("SETTINGS", cx, 60);

    // Tab headers
    const tabW = 120, tabH = 38;
    // Adjust tabStartX for three tabs (VISUAL, AUDIO, GAMEPLAY) so layout remains centered
    const tabStartX = cx - (tabW * 1.5) - 8;
    const tabY = 100;
    const tabs = [
        { id: 'VISUAL', label: 'VISUAL' },
        { id: 'AUDIO', label: 'AUDIO' },
        { id: 'GAMEPLAY', label: 'GAMEPLAY' },
        { id: 'OWNER', label: 'OWNER' }
    ];
    // compute a centered start X for a dynamic number of tabs so new tabs (OWNER) won't sit off-screen
    const tabsTotalWidth = tabs.length * tabW + (tabs.length - 1) * 8;
    const dynamicTabStartX = cx - (tabsTotalWidth / 2);
    for (let i = 0; i < tabs.length; i++) {
        const tx = dynamicTabStartX + i * (tabW + 8);
        ctx.fillStyle = (settingsTab === tabs[i].id) ? "#00FFFF" : "#444";
        roundRect(ctx, tx, tabY, tabW, tabH, 8, true, true);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1;
        roundRect(ctx, tx, tabY, tabW, tabH, 8, false, true);
        ctx.fillStyle = (settingsTab === tabs[i].id) ? "#000" : "#fff";
        ctx.font = "bold 14px Segoe UI";
        ctx.fillText(tabs[i].label, tx + tabW/2, tabY + 24);
    }

    // Main panel: dynamically size to viewport so it never goes off-screen
    const maxPanelW = Math.min(760, vWidth - 60);
    const panelW = maxPanelW;
    // Make panel height responsive: leave room for header, tabs and back button
    const panelH = Math.max(280, Math.min( vHeight - 220, 480 ));
    const panelX = cx - panelW / 2;
    // Place panel directly beneath the tabs so the tab header never overlaps the panel
    const panelY = tabY + tabH + 12;

    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 18;
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    roundRect(ctx, panelX, panelY, panelW, panelH, 12, true, false);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    roundRect(ctx, panelX, panelY, panelW, panelH, 12, false, true);

    // prepare interaction map for current tab (clear and repopulate)
    ctx._settingsAreas = [];

    // Compute common column X positions inside panel (keeps layout within bounds)
    const colLeft = panelX + 24;
    const colRight = panelX + panelW - 24;
    const contentStartY = panelY + 56;
    const lineGap = 48;

    // Render per-tab content with positions clamped inside panelH so nothing draws below the panel
    if (settingsTab === 'VISUAL') {
        ctx.fillStyle = "#00FFFF"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("VISUAL", colLeft, panelY + 32);

        // FPS slider (visual tuning)
        const sliderX = colLeft, sliderY = contentStartY, sliderW = Math.min(360, panelW - 120), sliderH = 24;
        ctx.fillStyle = "#222"; roundRect(ctx, sliderX, sliderY, sliderW, sliderH, 6, true, true);
        const fpsMin = 15, fpsMax = 240;
        let thumbT = targetFPS === 0 ? 1.0 : (Math.max(fpsMin, Math.min(fpsMax, targetFPS)) - fpsMin) / (fpsMax - fpsMin) * 0.92;
        const thumbX = sliderX + (thumbT * sliderW);
        ctx.fillStyle = "#00FF00"; roundRect(ctx, sliderX, sliderY, Math.max(5, thumbX - sliderX), sliderH, 5, true, false);
        ctx.beginPath(); ctx.arc(thumbX, sliderY + sliderH/2, 10, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "white"; ctx.font = "12px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText(targetFPS === 0 ? "UNLIMITED" : targetFPS + " FPS", sliderX + sliderW/2, sliderY + sliderH + 18);
        ctx._settingsAreas.push({ x: sliderX, y: sliderY, w: sliderW, h: sliderH, id: 'fps_slider' });

        // VSync toggle
        const vsX = sliderX, vsY = sliderY + lineGap;
        drawSettingsToggleVisual(vsX, vsY, "Vertical Sync", useVsync);
        ctx._settingsAreas.push({ x: vsX, y: vsY, w: 220, h: 30, id: 'vsync' });

        // Unlimited FPS toggle (restores previous "unlimited" option)
        const unlX = sliderX, unlY = vsY + lineGap;
        drawSettingsToggleVisual(unlX, unlY, "Unlimited FPS", targetFPS === 0);
        ctx._settingsAreas.push({ x: unlX, y: unlY, w: 220, h: 30, id: 'unl_toggle' });

        // Transitions toggle (moved down to account for new row)
        const tX = sliderX, tY = unlY + lineGap;
        drawSettingsToggleVisual(tX, tY, "Screen Transitions", MODS.transitions);
        ctx._settingsAreas.push({ x: tX, y: tY, w: 220, h: 30, id: 'transitions' });

        // Fullscreen moved to top-right of the VISUAL panel (opposite side of the title)
        // compute panel right edge and place button near the panel top
        const fsW = 160, fsH = 36;
        const fsX = panelX + panelW - fsW - 16;
        const fsY = panelY + 12;
        ctx.fillStyle = "#444"; roundRect(ctx, fsX, fsY, fsW, fsH, 6, true, true);
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText(document.fullscreenElement ? "EXIT FULLSCREEN" : "ENTER FULLSCREEN", fsX + fsW/2, fsY + 22);
        ctx._settingsAreas.push({ x: fsX, y: fsY, w: fsW, h: fsH, id: 'fullscreen' });

        // Add a Particles toggle inside VISUAL tab directly below Screen Transitions
        const particlesY = tY + lineGap; // moved to sit immediately under the transitions toggle
        drawSettingsToggleVisual(colLeft, particlesY, "Particles", (typeof MODS.particles === 'boolean') ? MODS.particles : true);
        ctx._settingsAreas.push({ x: colLeft, y: particlesY, w: 220, h: 30, id: 'particles' });

        // Event Mode selector (cycles: none -> birthday -> christmas -> halloween -> easter)
        const eventY = particlesY + lineGap;
        // display current event name
        const eventLabel = `Event: ${(EVENT_MODES && EVENT_MODES.active) ? EVENT_MODES.active.toUpperCase() : 'NONE'}`;
        ctx.fillStyle = "#444"; roundRect(ctx, colLeft, eventY, 220, 30, 6, true, true);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(colLeft, eventY, 220, 30);
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText(eventLabel, colLeft + 12, eventY + 20);
        ctx.textAlign = "start";
        // expose hit area for input handling
        ctx._settingsAreas.push({ x: colLeft, y: eventY, w: 220, h: 30, id: 'event_mode' });

        // Edit Stats button (visible in Settings -> VISUAL tab area)
        const editBtnX = colLeft;
        const editBtnY = eventY + 48;
        const editBtnW = 220;
        const editBtnH = 34;
        ctx.fillStyle = "#2E8B57";
        roundRect(ctx, editBtnX, editBtnY, editBtnW, editBtnH, 6, true, true);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
        roundRect(ctx, editBtnX, editBtnY, editBtnW, editBtnH, 6, false, true);
        ctx.fillStyle = "#000"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("EDIT STATS (stars / orbs / coins)", editBtnX + editBtnW/2, editBtnY + 22);
        ctx.textAlign = "start";
        ctx._settingsAreas.push({ x: editBtnX, y: editBtnY, w: editBtnW, h: editBtnH, id: 'edit_stats' });

        // Promote User button (new) - allows owner/mods to promote a username to moderator
        // Made more prominent so it's easier to spot in the settings UI
        const promoteX = colLeft;
        const promoteY = editBtnY + editBtnH + 12;
        const promoteW = 220;
        const promoteH = 38; // slightly taller for readability
        // bright gradient background to stand out
        const gradX1 = promoteX, gradY1 = promoteY, gradX2 = promoteX + promoteW, gradY2 = promoteY + promoteH;
        try {
            const g = ctx.createLinearGradient(gradX1, gradY1, gradX2, gradY2);
            g.addColorStop(0, "#FFDC5E");
            g.addColorStop(1, "#FFD700");
            ctx.fillStyle = g;
        } catch (e) {
            ctx.fillStyle = "#FFD700";
        }
        roundRect(ctx, promoteX, promoteY, promoteW, promoteH, 8, true, true);
        ctx.strokeStyle = "#222"; ctx.lineWidth = 1.5;
        roundRect(ctx, promoteX, promoteY, promoteW, promoteH, 8, false, true);
        ctx.fillStyle = "#000"; ctx.font = "bold 15px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("PROMOTE USER TO MODERATOR", promoteX + promoteW/2, promoteY + 24);
        ctx.textAlign = "start";
        // stronger hit area (same size) exported for input handling
        ctx._settingsAreas = ctx._settingsAreas || [];
        ctx._settingsAreas.push({ x: promoteX, y: promoteY, w: promoteW, h: promoteH, id: 'promote_user' });

    } else if (settingsTab === 'AUDIO') {
        ctx.fillStyle = "#00FFFF"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("AUDIO", colLeft, panelY + 32);

        // Music volume slider
        const mX = colLeft, mY = contentStartY, mW = Math.min(420, panelW - 120), mH = 20;
        ctx.fillStyle = "#222"; roundRect(ctx, mX, mY, mW, mH, 8, true, true);
        const mvThumb = mX + musicVolume * mW;
        ctx.fillStyle = "#00FFFF"; roundRect(ctx, mX, mY, mvThumb - mX, mH, 8, true, false);
        ctx.beginPath(); ctx.arc(mvThumb, mY + mH/2, 9, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "12px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("Music Volume", mX, mY - 10);
        ctx._settingsAreas.push({ x: mX, y: mY, w: mW, h: mH, id: 'music_volume' });

        // SFX volume slider
        const sX = colLeft, sY = mY + lineGap, sW = Math.min(420, panelW - 120), sH = 20;
        ctx.fillStyle = "#222"; roundRect(ctx, sX, sY, sW, sH, 8, true, true);
        const svThumb = sX + sfxVolume * sW;
        ctx.fillStyle = "#FFD700"; roundRect(ctx, sX, sY, svThumb - sX, sH, 8, true, false);
        ctx.beginPath(); ctx.arc(svThumb, sY + sH/2, 9, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "12px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("SFX Volume", sX, sY - 10);
        ctx._settingsAreas.push({ x: sX, y: sY, w: sW, h: sH, id: 'sfx_volume' });

    } else if (settingsTab === 'GAMEPLAY') {
        ctx.fillStyle = "#00FFFF"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("GAMEPLAY", colLeft, panelY + 32);

        // Auto-Restart toggle
        drawSettingsToggleVisual(colLeft, contentStartY, "Auto-Restart", MODS.autoRestart);
        ctx._settingsAreas.push({ x: colLeft, y: contentStartY, w: 220, h: 30, id: 'auto_restart' });

        // Click-between-frames toggle (moved into GAMEPLAY)
        drawSettingsToggleVisual(colLeft, contentStartY + lineGap, "Click Between Frames", clickBetweenFrames);
        ctx._settingsAreas.push({ x: colLeft, y: contentStartY + lineGap, w: 220, h: 30, id: 'cbf' });

        // Multiplayer moved into the GAMEPLAY tab (was previously in SOCIAL)
        drawSettingsToggleVisual(colLeft, contentStartY + (lineGap * 2), "Multiplayer Mode", MODS.multiplayer);
        ctx._settingsAreas.push({ x: colLeft, y: contentStartY + (lineGap * 2), w: 220, h: 30, id: 'multiplayer' });

        // NEW: Screen Shake toggle (controls whether screen shake occurs on death/effects)
        drawSettingsToggleVisual(colLeft, contentStartY + (lineGap * 3), "Screen Shake", (typeof MODS.screenShake === 'boolean') ? MODS.screenShake : true);
        ctx._settingsAreas.push({ x: colLeft, y: contentStartY + (lineGap * 3), w: 220, h: 30, id: 'screenshake' });

        // removed extraneous note to keep panel concise
    } else if (settingsTab === 'OWNER') {
        ctx.fillStyle = "#00FFFF"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("OWNER", colLeft, panelY + 32);

        // Only show owner controls to the actual owner (game creator or agreed OWNER_CANDIDATE)
        const canAccessOwner = currentUser && (currentUser.username === GAME_CREATOR || (currentUser.username === OWNER_CANDIDATE && ownerAgreed));

        ctx.font = "13px Segoe UI";
        if (!canAccessOwner) {
            ctx.fillStyle = "#ccc"; ctx.fillText("Owner-only controls (hidden).", colLeft, contentStartY);
            ctx.fillStyle = "#aaa"; ctx.fillText("Only the game owner can promote users or edit global stats here.", colLeft, contentStartY + lineGap);
        } else {
            ctx.fillStyle = "#fff"; ctx.fillText("Promote users to Moderator or Elder (Elder can rate levels).", colLeft, contentStartY);

            // Promote user button (launches prompt flow)
            const promoteX = colLeft;
            const promoteY = contentStartY + 36;
            const promoteW = 300;
            const promoteH = 44;
            ctx.fillStyle = "#FFD700";
            roundRect(ctx, promoteX, promoteY, promoteW, promoteH, 8, true, true);
            ctx.strokeStyle = "#222"; ctx.lineWidth = 1.5;
            roundRect(ctx, promoteX, promoteY, promoteW, promoteH, 8, false, true);
            ctx.fillStyle = "#000"; ctx.font = "bold 15px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("PROMOTE USER", promoteX + promoteW/2, promoteY + 28);
            ctx._settingsAreas.push({ x: promoteX, y: promoteY, w: promoteW, h: promoteH, id: 'promote_user' });

            // Edit Stats button (owner-only)
            const editBtnX = colLeft;
            const editBtnY = promoteY + promoteH + 16;
            const editBtnW = 300;
            const editBtnH = 40;
            ctx.fillStyle = "#2E8B57";
            roundRect(ctx, editBtnX, editBtnY, editBtnW, editBtnH, 6, true, true);
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
            roundRect(ctx, editBtnX, editBtnY, editBtnW, editBtnH, 6, false, true);
            ctx.fillStyle = "#000"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("EDIT GLOBAL STATS (owner)", editBtnX + editBtnW/2, editBtnY + 26);
            ctx._settingsAreas.push({ x: editBtnX, y: editBtnY, w: editBtnW, h: editBtnH, id: 'edit_stats' });

            // Event Selector (owner-only) - placed beneath Edit Global Stats
            const evX = colLeft;
            const evY = editBtnY + editBtnH + 12;
            const evW = 300;
            const evH = 40;
            ctx.fillStyle = "#8847FF"; // distinct purple to stand out
            roundRect(ctx, evX, evY, evW, evH, 8, true, true);
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
            roundRect(ctx, evX, evY, evW, evH, 8, false, true);
            ctx.fillStyle = "#fff"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("Event Selector", evX + evW/2, evY + 26);
            ctx._settingsAreas.push({ x: evX, y: evY, w: evW, h: evH, id: 'event_selector' });
        }
    } else if (settingsTab === 'SOCIAL') {
        ctx.fillStyle = "#00FFFF"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText("SOCIAL", colLeft, panelY + 32);

        // Multiplayer moved into SOCIAL tab: expose toggle here for Social grouping
        drawSettingsToggleVisual(colLeft, contentStartY, "Multiplayer Mode", MODS.multiplayer);
        ctx._settingsAreas.push({ x: colLeft, y: contentStartY, w: 220, h: 30, id: 'multiplayer' });

        ctx.fillStyle = "#aaa"; ctx.font = "12px Segoe UI"; ctx.fillText("Connect your account to sync stats and comments.", colLeft, contentStartY + lineGap * 2);
    }

    // Back Button (placed below panel, but clamped to viewport)
    const btn = SETTINGS_BUTTONS.back;
    // Move Back button to top-left for consistent placement with other screens
    btn.x = 20;
    btn.y = 20;
    btn.w = 80; btn.h = 40;
    // Ensure the outline is drawn with a consistent white stroke so it never appears faded
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#444";
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8, true, true);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("BACK", btn.x + btn.w/2, btn.y + 26);
    ctx.textAlign = "start";

    // Helper: expose small utility used by the above render for toggle visuals
    function drawSettingsToggleVisual(x, y, label, value) {
        const size = 22;
        const active = !!value;
        ctx.fillStyle = active ? "#00FF00" : "#333";
        roundRect(ctx, x, y, size, size, 5, true, true);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2;
        roundRect(ctx, x, y, size, size, 5, false, true);
        if (active) { ctx.fillStyle = "#000"; ctx.fillRect(x + 4, y + 4, size - 8, size - 8); }
        ctx.fillStyle = "white"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "left";
        ctx.fillText(label, x + size + 12, y + 16);
    }
}

function drawLevelSelect() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    ctx.fillStyle = "white"; ctx.font = "bold 40px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("MAIN LEVELS", vWidth/2, 60);

    const listX = (vWidth - 400) / 2;
    const baseListY = 100;
    const listW = 400;
    const listH = Math.max(200, vHeight - 160);

    // clamp scroll for main levels (only two items but keep generic)
    const itemH = 42;
    const contentH = Math.max(0, MAIN_LEVEL_NAMES.length * itemH);
    const maxScroll = Math.max(0, contentH - (listH - 20));
    if (mainLevelsScroll < 0) mainLevelsScroll = 0;
    if (mainLevelsScroll > maxScroll) mainLevelsScroll = maxScroll;

    const listY = baseListY - mainLevelsScroll;

    // List container background
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(listX - 10, baseListY - 10, listW + 20, listH);
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.strokeRect(listX - 10, baseListY - 10, listW + 20, listH);

    for (let i = 0; i < MAIN_LEVEL_NAMES.length; i++) {
        const itemY = listY + i * itemH;
        // skip rows not visible
        if (itemY + 38 < baseListY || itemY > baseListY + listH - 20) continue;

        ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(listX, itemY, listW, 38);
        ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 1; ctx.strokeRect(listX, itemY, listW, 38);
        
        ctx.fillStyle = "white"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "left";
        const displayName = MAIN_LEVEL_NAMES[i] || "Level " + (i + 1);
        
        const mainDiffs = ["Easy", "Normal", "Hard", "Harder", "Insane", "Easy Demon", "Medium Demon", "Hard Demon", "Insane Demon"];
        const diff = mainDiffs[i] || "Normal";
        const icon = DIFF_ICONS[diff];
        if (icon && icon.complete) {
            ctx.drawImage(icon, listX + 5, itemY + 5, 28, 28);
            ctx.fillText((i + 1) + ". " + displayName, listX + 40, itemY + 24);
        } else {
            ctx.fillText((i + 1) + ". " + displayName, listX + 10, itemY + 24);
        }
        
        const prog = Math.floor(getMainLevelProgress(i) * 100);
        ctx.font = "11px Segoe UI"; ctx.fillStyle = prog >= 100 ? "#00FF00" : "#aaa";
        ctx.textAlign = "right";
        ctx.fillText(prog + "%", listX + 320, itemY + 24);
        
        // View Button
        ctx.fillStyle = "#00FF00"; ctx.fillRect(listX + 330, itemY + 5, 60, 28);
        ctx.fillStyle = "black"; ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("VIEW", listX + 360, itemY + 24);
    }

    // Scrollbar for main list (in case more items are added)
    const scrollBarH = listH - 20;
    const contentTotal = contentH || scrollBarH;
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(listX + listW + 5, baseListY, 8, scrollBarH);
    if (contentTotal > 0) {
        const handleH = Math.max(20, (scrollBarH * (scrollBarH / contentTotal)));
        const handleY = baseListY + (mainLevelsScroll / Math.max(1, contentTotal - (listH - 20))) * (scrollBarH - handleH || 0);
        ctx.fillStyle = "cyan";
        ctx.fillRect(listX + listW + 5, handleY, 8, handleH);
    }

    const btn = LEVEL_SELECT_BUTTONS.back; ctx.fillStyle = btn.color; ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(btn.label, btn.x + btn.w/2, btn.y + 25); ctx.textAlign = "start";
}

function drawButton(btn) {
    const s = btn.scale || 1.0;
    ctx.save(); ctx.translate(btn.x, btn.y); ctx.scale(s, s); ctx.translate(-btn.x, -btn.y);
    ctx.beginPath(); ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
    ctx.fillStyle = btn.color; ctx.shadowBlur = 15; ctx.shadowColor = btn.color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = COLORS.menuBtnBorder; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = "white"; ctx.font = (btn.r * 0.8) + "px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(btn.label, btn.x, btn.y + 2);
    ctx.restore();
}

function drawPlayerSkin(ctx, x, y, size, skinId, color, angle, type, flipY = false) {
    // If we have preloaded external cube icons, use the matching icon for the cube skinId (0..n)
    if (type === 'cube') {
        const img = (Array.isArray(CUBE_ICONS) && CUBE_ICONS[skinId]) ? CUBE_ICONS[skinId] : null;
        if (img && img.complete && img.naturalWidth > 0) {
            // Tint textured icon using an offscreen canvas while preserving texture detail.
            const drawSize = (size <= 50) ? Math.round(size * 1.1) : size;
            const off = document.createElement('canvas');
            off.width = drawSize;
            off.height = drawSize;
            const octx = off.getContext('2d');

            // draw the original image
            octx.drawImage(img, 0, 0, drawSize, drawSize);

            // multiply tint to preserve highlights/shadows while adding color
            octx.globalCompositeOperation = 'multiply';
            octx.fillStyle = color || '#ffffff';
            octx.fillRect(0, 0, drawSize, drawSize);

            // restore original alpha by drawing the original image using destination-in
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(img, 0, 0, drawSize, drawSize);

            ctx.save();
            ctx.translate(x, y);
            if (flipY) ctx.scale(1, -1);
            ctx.rotate(angle);
            ctx.drawImage(off, -drawSize/2, -drawSize/2, drawSize, drawSize);
            ctx.restore();
            return;
        }
    }

    ctx.save(); ctx.translate(x, y); 
    if (flipY) ctx.scale(1, -1);
    ctx.rotate(angle);
    ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    const s = size, s2 = size / 2, s4 = size / 4;
    // ... (Skin drawing code omitted for brevity but preserved in output)
    if (type === 'ball') {
        // Try to render a textured/tinted ball using preloaded BALL_ICONS if available.
        const img = (Array.isArray(BALL_ICONS) && BALL_ICONS[skinId]) ? BALL_ICONS[skinId] : null;
        if (img && img.complete && img.naturalWidth > 0) {
            // Draw to offscreen canvas so we can tint the texture while preserving highlights.
            const drawSize = Math.max(1, Math.round(s * 1.18));
            const off = document.createElement('canvas');
            off.width = drawSize;
            off.height = drawSize;
            const octx = off.getContext('2d');
            // draw the texture centered and scaled to cover the circle nicely
            octx.drawImage(img, 0, 0, drawSize, drawSize);
            // multiply tint to preserve texture detail
            octx.globalCompositeOperation = 'multiply';
            octx.fillStyle = color || '#ffffff';
            octx.fillRect(0, 0, drawSize, drawSize);
            // restore alpha mask from original image
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(img, 0, 0, drawSize, drawSize);

            // draw circular mask to trim to ball shape
            const mask = document.createElement('canvas');
            mask.width = drawSize;
            mask.height = drawSize;
            const mctx = mask.getContext('2d');
            mctx.fillStyle = '#000';
            mctx.beginPath();
            mctx.arc(drawSize/2, drawSize/2, drawSize/2, 0, Math.PI*2);
            mctx.fill();

            // apply mask
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(mask, 0, 0);

            ctx.save();
            ctx.translate(0, 0);
            ctx.drawImage(off, -drawSize/2, -drawSize/2, drawSize, drawSize);
            ctx.restore();

            // Draw subtle outline (made transparent to remove dark ring around textured ball icons)
            ctx.strokeStyle = 'rgba(0,0,0,0)';
            ctx.lineWidth = Math.max(1, drawSize * 0.03);
            ctx.beginPath(); ctx.arc(0, 0, drawSize/2 - ctx.lineWidth/2, 0, Math.PI*2); ctx.stroke();
        } else {
            // Fallback vector rendering when texture unavailable
            ctx.beginPath(); ctx.arc(0, 0, s2, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();
            if (skinId === 1) { ctx.beginPath(); ctx.arc(0, 0, s4, 0, Math.PI*2); ctx.stroke(); }
            else if (skinId === 2) { for(let i=0; i<8; i++) { ctx.beginPath(); ctx.moveTo(0,0); const a=(i/8)*Math.PI*2; ctx.lineTo(Math.cos(a)*s2, Math.sin(a)*s2); ctx.stroke(); } }
            else if (skinId === 3) { ctx.beginPath(); ctx.arc(0, 0, s2, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s4, 0, Math.PI*2); ctx.stroke(); }
            else if (skinId === 4) { ctx.beginPath(); ctx.moveTo(-s2, 0); ctx.lineTo(s2, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -s2); ctx.lineTo(0, s2); ctx.stroke(); }
            else if (skinId === 5) { ctx.strokeRect(-s4, -s4, s2, s2); }
            else if (skinId === 6) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(s4, 0, 2, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(-s4, 0, 2, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(0, s4, 2, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(0, -s4, 2, 0, Math.PI*2); ctx.fill(); }
            else if (skinId === 7) { ctx.beginPath(); ctx.arc(0, 0, s2-5, 0, Math.PI*2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(s2, 0); ctx.stroke(); }
            else if (skinId === 8) { ctx.beginPath(); ctx.arc(0, 0, s/3, 0, Math.PI*2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s/6, 0, Math.PI*2); ctx.fill(); }
            else if (skinId === 9) { ctx.beginPath(); ctx.arc(0, 0, s2, 0, Math.PI); ctx.stroke(); ctx.fillRect(-s4, -s4, 5, 5); ctx.fillRect(s4-5, -s4, 5, 5); }
        }
    } else if (type === 'ship') {
        // If a preloaded ship texture exists, use it for ship skinIds 0..2 to render a textured ship
        const useShipTexture = (id) => {
            if (id === 0) return (typeof SHIP_ICON !== 'undefined' && SHIP_ICON.complete && SHIP_ICON.naturalWidth > 0) ? SHIP_ICON : null;
            if (id === 1) return (typeof SHIP_ICON_1 !== 'undefined' && SHIP_ICON_1.complete && SHIP_ICON_1.naturalWidth > 0) ? SHIP_ICON_1 : null;
            if (id === 2) return (typeof SHIP_ICON_2 !== 'undefined' && SHIP_ICON_2.complete && SHIP_ICON_2.naturalWidth > 0) ? SHIP_ICON_2 : null;
            if (id === 3) return (typeof SHIP_ICON_3 !== 'undefined' && SHIP_ICON_3.complete && SHIP_ICON_3.naturalWidth > 0) ? SHIP_ICON_3 : null;
            if (id === 4) return (typeof SHIP_ICON_4 !== 'undefined' && SHIP_ICON_4.complete && SHIP_ICON_4.naturalWidth > 0) ? SHIP_ICON_4 : null;
            if (id === 5) return (typeof SHIP_ICON_5 !== 'undefined' && SHIP_ICON_5.complete && SHIP_ICON_5.naturalWidth > 0) ? SHIP_ICON_5 : null;
            if (id === 6) return (typeof SHIP_ICON_6 !== 'undefined' && SHIP_ICON_6.complete && SHIP_ICON_6.naturalWidth > 0) ? SHIP_ICON_6 : null;
            if (id === 7) return (typeof SHIP_ICON_7 !== 'undefined' && SHIP_ICON_7.complete && SHIP_ICON_7.naturalWidth > 0) ? SHIP_ICON_7 : null;
            if (id === 8) return (typeof SHIP_ICON_8 !== 'undefined' && SHIP_ICON_8.complete && SHIP_ICON_8.naturalWidth > 0) ? SHIP_ICON_8 : null;
            return null;
        };

        const shipImg = useShipTexture(skinId);
        if (shipImg) {
            ctx.save();
            // Redundant flip removed, handled by top-level generic transform
            ctx.translate(0, 0);
            // Draw the ship texture while preserving its aspect ratio and scale it up so the ship reads larger
            const imgW = shipImg.naturalWidth;
            const imgH = shipImg.naturalHeight;
            const imgRatio = imgH / imgW;
            // increase base width to make the ship bigger, then compute height from the scaled width to keep aspect ratio
            const widthScale = 1.35; // scale factor to enlarge ship
            const drawSizeW = Math.round(size * widthScale);
            const drawSizeH = Math.max(1, Math.round(drawSizeW * imgRatio * 1.18)); // preserve slight height boost

            // Tint ship texture into selected color using offscreen canvas while preserving details
            const off = document.createElement('canvas');
            off.width = drawSizeW;
            off.height = drawSizeH;
            const octx = off.getContext('2d');
            // draw original texture
            octx.drawImage(shipImg, 0, 0, drawSizeW, drawSizeH);
            // multiply tint so texture luminance is preserved
            octx.globalCompositeOperation = 'multiply';
            octx.fillStyle = color || '#ffffff';
            octx.fillRect(0, 0, drawSizeW, drawSizeH);
            // restore alpha mask from original image
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(shipImg, 0, 0, drawSizeW, drawSizeH);

            ctx.drawImage(off, -drawSizeW/2, -drawSizeH/2, drawSizeW, drawSizeH);
            ctx.restore();
        } else {
            // fallback vector ship if texture not ready or not available
            if (skinId === 0) {
                ctx.beginPath(); ctx.moveTo(s2, 0); ctx.bezierCurveTo(s4, -s2, -s4, -s2, -s2, -s4); ctx.lineTo(-s2, s4); ctx.bezierCurveTo(-s4, s2, s4, s2, s2, 0); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#00E5FF'; ctx.beginPath(); ctx.arc(0, -s/8, s/6, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-s4, 0); ctx.lineTo(-s2, s2); ctx.lineTo(0, 0); ctx.stroke();
            } else if (skinId === 1) {
                ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(-s4, -s4); ctx.lineTo(-s2, -s2); ctx.lineTo(-s4, 0); ctx.lineTo(-s2, s4); ctx.lineTo(0, s4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s4, -s/8, s/12, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(s4+1, -s/8, s/20, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.moveTo(s4, s4); ctx.lineTo(s2-5, s4-5); ctx.stroke();
            } else if (skinId === 2) {
                ctx.beginPath(); ctx.moveTo(s2+5, 0); ctx.lineTo(-s4, -s4); ctx.lineTo(-s2, -s2); ctx.lineTo(-s2+10, 0); ctx.lineTo(-s2, s2); ctx.lineTo(-s4, s4); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s2, 0); ctx.lineTo(s2, 0); ctx.stroke();
            } else if (skinId === 3) { ctx.beginPath(); ctx.ellipse(0, 0, s2, s4+5, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(0,255,255,0.5)'; ctx.beginPath(); ctx.arc(0, -s4, s4, Math.PI, 0); ctx.fill(); ctx.stroke(); }
            else if (skinId === 4) { ctx.beginPath(); ctx.moveTo(s2, s4); ctx.lineTo(s4, -s4); ctx.lineTo(-s4, -s2); ctx.lineTo(-s2, 0); ctx.lineTo(-s4, s4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -s/6, s/10, 0, Math.PI*2); ctx.fill(); ctx.stroke(); }
            else if (skinId === 5) { ctx.fillRect(-s2, -s4, s, s2); ctx.strokeRect(-s2, -s4, s, s2); ctx.fillRect(s4, -s4-5, 20, 10); ctx.strokeRect(s4, -s4-5, 20, 10); ctx.fillStyle = '#333'; ctx.fillRect(-s2+5, s4, s-10, 5); }
            else if (skinId === 6) { ctx.beginPath(); ctx.moveTo(s2+10, 0); ctx.lineTo(-s2, -s4); ctx.lineTo(-s2, s4); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s2, 0); ctx.lineTo(s2, 0); ctx.stroke(); }
            else if (skinId === 7) { ctx.beginPath(); ctx.moveTo(s4, -s2); ctx.quadraticCurveTo(s2, 0, s4, s2); ctx.lineTo(-s4, s2); ctx.quadraticCurveTo(-s2, 0, -s4, -s2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s4, 0); ctx.lineTo(-s2-5, 0); ctx.stroke(); }
            else if (skinId === 8) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(0, -s2); ctx.lineTo(-s2, 0); ctx.lineTo(0, s2); ctx.fill(); ctx.stroke(); ctx.strokeRect(-s4, -s4, s2, s2); }
            else if (skinId === 9) { ctx.beginPath(); ctx.moveTo(s2, -s4); ctx.lineTo(s2, s4); ctx.lineTo(-s2, s4); ctx.lineTo(-s2, -s4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#555'; ctx.fillRect(-s4, -s4+5, s2, s2-10); }
        }
    } else if (type === 'wave') {
        // Prefer using preloaded textured wave icons when available (WAVE_ICONS), fall back to vector shapes.
        const waveImg = (Array.isArray(WAVE_ICONS) && WAVE_ICONS[skinId]) ? WAVE_ICONS[skinId] : null;
        if (waveImg && waveImg.complete && waveImg.naturalWidth > 0) {
            // Draw a textured wave, slightly wider than base size for visibility.
            // Reduce vertical scale so wave icons appear a bit less tall.
            const drawW = Math.round(s * 1.1);
            const drawH = Math.round(s * 0.88); // reduced Y scale
            // Tint the texture to the player's color while preserving highlights using an offscreen canvas
            const off = document.createElement('canvas');
            off.width = drawW;
            off.height = drawH;
            const octx = off.getContext('2d');
            octx.drawImage(waveImg, 0, 0, drawW, drawH);
            octx.globalCompositeOperation = 'multiply';
            octx.fillStyle = color || '#ffffff';
            octx.fillRect(0, 0, drawW, drawH);
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(waveImg, 0, 0, drawW, drawH);
            ctx.drawImage(off, -drawW/2, -drawH/2, drawW, drawH);
        } else {
            // Vector fallbacks for small sizes if texture not ready
            if (skinId === 0) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(-s2, -s2); ctx.lineTo(-s2, s2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            else if (skinId === 1) { ctx.beginPath(); ctx.moveTo(s2+5, 0); ctx.lineTo(-s2, -s4); ctx.lineTo(-s2, s4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            else if (skinId === 2) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(-s2, -s2); ctx.lineTo(-s2, s2); ctx.closePath(); ctx.stroke(); ctx.lineWidth = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s2, -s4); ctx.lineTo(-s2, s4); ctx.fill(); }
            else if (skinId === 3) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(0, -s2); ctx.lineTo(-s2, 0); ctx.lineTo(0, s2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            else if (skinId === 4) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(-s2, -s2); ctx.lineTo(-s2, s2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-s2, 0); ctx.lineTo(s4, 0); ctx.stroke(); }
            else if (skinId === 5) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(0, -s4); ctx.lineTo(-s2, -s2); ctx.lineTo(-s4, 0); ctx.lineTo(-s2, s2); ctx.lineTo(0, s4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            else if (skinId === 6) { ctx.beginPath(); ctx.arc(0, 0, s4, 0, Math.PI*2); ctx.rect(-s2, -s4, s2, s2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s4, -s4); ctx.lineTo(s2, 0); ctx.lineTo(s4, s4); ctx.fill(); ctx.stroke(); }
            else if (skinId === 7) { ctx.beginPath(); ctx.moveTo(s2, -s4); ctx.lineTo(s2, s4); ctx.lineTo(-s2, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            else if (skinId === 8) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.lineTo(-s2, -s2); ctx.lineTo(-s4, -s4); ctx.lineTo(-s2, 0); ctx.lineTo(-s4, s4); ctx.lineTo(-s2, s2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
            else if (skinId === 9) { ctx.beginPath(); ctx.moveTo(s2, 0); ctx.quadraticCurveTo(0, -s2, -s2, -s4); ctx.lineTo(-s2, s4); ctx.quadraticCurveTo(0, s2, s2, 0); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, -s/8, 2, 0, Math.PI*2); ctx.fill(); }
        }
    } else if (type === 'ufo') {
        // Use any available preloaded UFO texture from UFO_ICONS by skinId, falling back to the single UFO_ICON and then to vector fallback.
        const ufoImg = (Array.isArray(UFO_ICONS) && UFO_ICONS[skinId]) ? UFO_ICONS[skinId] : (typeof UFO_ICON !== 'undefined' ? UFO_ICON : null);
        if (ufoImg && ufoImg.complete && ufoImg.naturalWidth > 0) {
            ctx.save();
            // Redundant flip removed, handled by top-level generic transform
            const imgW = ufoImg.naturalWidth, imgH = ufoImg.naturalHeight;
            const imgRatio = imgH / imgW;
            // Draw the UFO slightly larger than the base 'size' so textures read bigger
            const drawW = Math.round(size * 1.15);
            const drawH = Math.max(1, Math.round(drawW * imgRatio));

            // Tint UFO texture using offscreen canvas to preserve highlights
            const off = document.createElement('canvas');
            off.width = drawW;
            off.height = drawH;
            const octx = off.getContext('2d');
            octx.drawImage(ufoImg, 0, 0, drawW, drawH);
            // tint while preserving highlights: multiply then restore alpha mask like other textured skins
            octx.globalCompositeOperation = 'multiply';
            octx.fillStyle = color || '#ffffff';
            octx.fillRect(0, 0, drawW, drawH);
            // restore original alpha so texture detail is preserved
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(ufoImg, 0, 0, drawW, drawH);

            // Center the textured UFO on the player's center; remove extra vertical offset so sizing matches cube.
            ctx.drawImage(off, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
        }
    } else if (type === 'swing') {
        const swingImg = (Array.isArray(SWING_ICONS) && SWING_ICONS[skinId]) ? SWING_ICONS[skinId] : null;
        if (swingImg && swingImg.complete && swingImg.naturalWidth > 0) {
            ctx.save();
            // Swingcopter textures no longer flip vertically per user request
            const iw = swingImg.naturalWidth, ih = swingImg.naturalHeight;
            const ar = ih / iw;
            const drawW = Math.round(size * 1.22);
            const drawH = Math.round(drawW * ar);

            const off = document.createElement('canvas');
            off.width = drawW; off.height = drawH;
            const octx = off.getContext('2d');
            octx.drawImage(swingImg, 0, 0, drawW, drawH);
            octx.globalCompositeOperation = 'multiply';
            octx.fillStyle = color || '#ffffff';
            octx.fillRect(0, 0, drawW, drawH);
            octx.globalCompositeOperation = 'destination-in';
            octx.drawImage(swingImg, 0, 0, drawW, drawH);

            ctx.drawImage(off, -drawW/2, -drawH/2, drawW, drawH);
            ctx.restore();
        } else {
            // fallback vector swing
            ctx.beginPath(); ctx.arc(0, 0, size/2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.strokeRect(-size/4, -size/4, size/2, size/2);
        }
    } else {
        ctx.fillRect(-s2, -s2, s, s); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(-s2, -s2, s, s); ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineWidth = size / 10;
        if (skinId === 0) { const faceSize = s / 4; ctx.fillRect(faceSize/2, -faceSize, faceSize, faceSize); ctx.fillRect(0, faceSize/4, faceSize * 1.5, faceSize/2); }
        else if (skinId === 1) { ctx.fillStyle = '#fff'; ctx.fillRect(-s/4, -s/4, s/2, s/2); ctx.fillStyle = '#000'; ctx.fillRect(-s/8, -s/8, s/4, s/4); }
        else if (skinId === 2) { ctx.fillStyle = '#000'; ctx.fillRect(-s/4, -s/4, s/8, s/8); ctx.fillRect(s/8, -s/4, s/8, s/8); ctx.fillRect(-s/8, -s/8, s4, s4); ctx.fillRect(-s/4, s/8, s/8, s/8); ctx.fillRect(s/8, s/8, s/8, s/8); }
        else if (skinId === 3) { ctx.beginPath(); ctx.moveTo(-s/3, -s/3); ctx.lineTo(s/3, s/3); ctx.moveTo(s/3, -s/3); ctx.lineTo(-s/3, s/3); ctx.stroke(); }
        else if (skinId === 4) { ctx.strokeRect(-s/3, -s/3, s/1.5, s/1.5); ctx.fillRect(-s/8, -s/8, s4, s4); }
        else if (skinId === 5) { ctx.beginPath(); ctx.moveTo(0, -s/3); ctx.lineTo(s/3, 0); ctx.lineTo(0, s/3); ctx.lineTo(-s/3, 0); ctx.closePath(); ctx.fill(); }
        else if (skinId === 6) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-s2, -s/6, s, s/3); }
        else if (skinId === 7) { ctx.fillStyle = '#000'; ctx.fillRect(-s2, -s/3, s, s/3); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-s/6, -s/6, s/10, 0, Math.PI*2); ctx.fill(); ctx.beginPath(); ctx.arc(s/6, -s/6, s/10, 0, Math.PI*2); ctx.fill(); }
        else if (skinId === 8) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-s2, -s2, s2, s2); ctx.fillRect(0, 0, s2, s2); }
        else if (skinId === 9) { ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.moveTo(0, -s/2); ctx.lineTo(0, s/2); ctx.moveTo(-s/2, 0); ctx.lineTo(s/2, 0); ctx.stroke(); }
    }
    ctx.restore();
}

function drawSkinsMenu() {
    drawBackground(menuScrollX, 0, true);
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    ctx.fillStyle = "white"; ctx.font = "bold 40px Segoe UI"; ctx.textAlign = "center"; ctx.shadowColor = "black"; ctx.shadowBlur = 4; ctx.fillText("SKIN SHOP", vWidth / 2, 60);
    
    // Currency Display
    ctx.fillStyle = "#00BFFF"; ctx.font = "bold 20px Segoe UI"; ctx.textAlign = "right";
    if (ORB_IMG && ORB_IMG.complete) {
        ctx.drawImage(ORB_IMG, vWidth - 50, 18, 24, 24);
        ctx.fillText(playerStats.orbs, vWidth - 55, 40);
    } else {
        ctx.fillText("🔵 " + playerStats.orbs, vWidth - 50, 40);
    }
    ctx.textAlign = "center";

    const centerX = vWidth / 2, tabY = 80, tabW = 100, tabH = 40;
    
    ctx.fillStyle = editingSkinMode === 'cube' ? "rgba(0, 255, 0, 0.5)" : "rgba(0, 0, 0, 0.5)"; ctx.fillRect(centerX - 330, tabY, tabW, tabH); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(centerX - 330, tabY, tabW, tabH); ctx.fillStyle = "#fff"; ctx.font = "bold 13px Segoe UI"; ctx.fillText("CUBE", centerX - 280, tabY + 25);
    ctx.fillStyle = editingSkinMode === 'ship' ? "rgba(255, 105, 180, 0.5)" : "rgba(0, 0, 0, 0.5)"; ctx.fillRect(centerX - 220, tabY, tabW, tabH); ctx.strokeRect(centerX - 220, tabY, tabW, tabH); ctx.fillStyle = "#fff"; ctx.fillText("SHIP", centerX - 170, tabY + 25);
    ctx.fillStyle = editingSkinMode === 'ball' ? "rgba(255, 69, 0, 0.5)" : "rgba(0, 0, 0, 0.5)"; ctx.fillRect(centerX - 110, tabY, tabW, tabH); ctx.strokeRect(centerX - 110, tabY, tabW, tabH); ctx.fillStyle = "#fff"; ctx.fillText("BALL", centerX - 60, tabY + 25);
    ctx.fillStyle = editingSkinMode === 'ufo' ? "rgba(255, 165, 0, 0.5)" : "rgba(0, 0, 0, 0.5)"; ctx.fillRect(centerX + 0, tabY, tabW, tabH); ctx.strokeRect(centerX + 0, tabY, tabW, tabH); ctx.fillStyle = "#fff"; ctx.fillText("UFO", centerX + 50, tabY + 25);
    ctx.fillStyle = editingSkinMode === 'wave' ? "rgba(0, 191, 255, 0.5)" : "rgba(0, 0, 0, 0.5)"; ctx.fillRect(centerX + 110, tabY, tabW, tabH); ctx.strokeRect(centerX + 110, tabY, tabW, tabH); ctx.fillStyle = "#fff"; ctx.fillText("WAVE", centerX + 160, tabY + 25);
    ctx.fillStyle = editingSkinMode === 'swing' ? "rgba(209, 82, 255, 0.5)" : "rgba(0, 0, 0, 0.5)"; ctx.fillRect(centerX + 220, tabY, tabW, tabH); ctx.strokeRect(centerX + 220, tabY, tabW, tabH); ctx.fillStyle = "#fff"; ctx.fillText("SWING", centerX + 270, tabY + 25);

    const gap = 100; const gridWidth = 500; const startX = (vWidth - gridWidth) / 2 + (gap/2);
    // vertical scroll: allow the skins grid to be scrolled via skinsScroll
    const rows = Math.ceil(10 / 5);
    const contentH = rows * gap;
    const visibleH = Math.max(0, vHeight - 300);
    // clamp skinsScroll
    const maxScroll = Math.max(0, contentH - visibleH + 40);
    if (skinsScroll < 0) skinsScroll = 0;
    if (skinsScroll > maxScroll) skinsScroll = maxScroll;
    const startY = 160 - skinsScroll;

    for(let i=0; i<10; i++) {
        const row = Math.floor(i / 5), col = i % 5;
        const x = startX + col * gap, y = startY + row * gap;
        
        const isUnlocked = (playerStats.unlockedSkins[editingSkinMode] || []).includes(i);
        const isSelected = (editingSkinMode === 'cube' && playerSkin === i) || 
                          (editingSkinMode === 'wave' && playerWaveSkin === i) || 
                          (editingSkinMode === 'ship' && playerShipSkin === i) || 
                          (editingSkinMode === 'ball' && playerBallSkin === i) || 
                          (editingSkinMode === 'ufo' && playerUfoSkin === i) ||
                          (editingSkinMode === 'swing' && playerSwingSkin === i);

        if (isSelected) {
            ctx.fillStyle = "rgba(0, 255, 0, 0.3)"; ctx.fillRect(x - 40, y - 40, 80, 80); ctx.strokeStyle = "#00FF00"; ctx.lineWidth = 3; ctx.strokeRect(x - 40, y - 40, 80, 80);
        } else if (!isUnlocked) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.6)"; ctx.fillRect(x - 40, y - 40, 80, 80); ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 1; ctx.strokeRect(x - 40, y - 40, 80, 80);
            ctx.fillStyle = "white"; ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center";
            if (ORB_IMG && ORB_IMG.complete) {
                ctx.drawImage(ORB_IMG, x - 25, y + 22, 16, 16);
                ctx.fillText(SKIN_COST, x + 5, y + 35);
            } else {
                ctx.fillText("🔵" + SKIN_COST, x, y + 35);
            }
        }

        drawPlayerSkin(ctx, x, y, 50, i, playerColor, 0, editingSkinMode, false);
    }
    
    ctx.fillStyle = "white"; ctx.font = "bold 40px Segoe UI"; ctx.fillText("SELECT COLOR", vWidth / 2, 380);

    // Death Effect chooser UI
    ctx.fillStyle = "#fff"; ctx.font = "bold 20px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("DEATH EFFECT", vWidth/2, 430);

    const deathBoxW = 220, deathBoxH = 70;
    const deathStartX = vWidth/2 - deathBoxW - 10;
    const deathStartY = 450;

    // Draw options for each effect
    for (let i=0;i<deathEffects.length;i++) {
        const d = deathEffects[i];
        const bx = (i === 0) ? deathStartX : (vWidth/2 + 10);
        const by = deathStartY;
        const unlocked = (d.cost === 0) || (playerStats.unlockedSkins.death && playerStats.unlockedSkins.death.includes(d.id));
        const selected = selectedDeathEffect === d.id;

        ctx.fillStyle = selected ? "rgba(0,255,0,0.25)" : (unlocked ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.6)");
        ctx.fillRect(bx, by, deathBoxW, deathBoxH);
        ctx.strokeStyle = selected ? "#00FF00" : "#00FFFF";
        ctx.lineWidth = selected ? 3 : 1;
        ctx.strokeRect(bx, by, deathBoxW, deathBoxH);

        ctx.fillStyle = "white";
        ctx.font = "bold 16px Segoe UI";
        ctx.fillText(d.label, bx + deathBoxW/2, by + 28);

        ctx.font = "12px Segoe UI";
        if (d.cost > 0) {
            ctx.fillStyle = unlocked ? "#00FF00" : "#FFD700";
            ctx.fillText("Cost: " + d.cost + " 🔵", bx + deathBoxW/2, by + 48);
        } else {
            ctx.fillStyle = "#ccc";
            ctx.fillText("Free", bx + deathBoxW/2, by + 48);
        }
    }

    // small hint
    ctx.fillStyle = "#aaa"; ctx.font = "12px Segoe UI"; ctx.fillText("Choose your death effect; purchase with money if locked.", vWidth/2, deathStartY + deathBoxH + 20);
    // Color slider (continuous) instead of discrete color swatches
    const sliderW = Math.min(420, vWidth * 0.8);
    const sliderX = (vWidth - sliderW) / 2;
    const sliderY = 400;
    const sliderH = 36;

    // draw gradient using AVAILABLE_COLORS stops
    const grad = ctx.createLinearGradient(sliderX, 0, sliderX + sliderW, 0);
    for (let i = 0; i < AVAILABLE_COLORS.length; i++) {
        const t = i / (AVAILABLE_COLORS.length - 1);
        grad.addColorStop(t, AVAILABLE_COLORS[i]);
    }
    ctx.fillStyle = grad;
    // rounded background for slider
    ctx.beginPath();
    const r = 8;
    ctx.moveTo(sliderX + r, sliderY);
    ctx.lineTo(sliderX + sliderW - r, sliderY);
    ctx.quadraticCurveTo(sliderX + sliderW, sliderY, sliderX + sliderW, sliderY + r);
    ctx.lineTo(sliderX + sliderW, sliderY + sliderH - r);
    ctx.quadraticCurveTo(sliderX + sliderW, sliderY + sliderH, sliderX + sliderW - r, sliderY + sliderH);
    ctx.lineTo(sliderX + r, sliderY + sliderH);
    ctx.quadraticCurveTo(sliderX, sliderY + sliderH, sliderX, sliderY + sliderH - r);
    ctx.lineTo(sliderX, sliderY + r);
    ctx.quadraticCurveTo(sliderX, sliderY, sliderX + r, sliderY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 2;
    ctx.stroke();

    // draw slider thumb at current playerColor position
    // helper: sample palette by interpolating between stops
    function samplePalette(t) {
        if (t <= 0) return AVAILABLE_COLORS[0];
        if (t >= 1) return AVAILABLE_COLORS[AVAILABLE_COLORS.length - 1];
        const total = AVAILABLE_COLORS.length - 1;
        const idx = Math.floor(t * total);
        const localT = (t * total) - idx;
        const cA = AVAILABLE_COLORS[idx];
        const cB = AVAILABLE_COLORS[Math.min(idx + 1, total)];
        const a = hexToRgb(cA), b = hexToRgb(cB);
        const lerp = (v1, v2, u) => Math.round(v1 + (v2 - v1) * u);
        return rgbToHex(lerp(a.r, b.r, localT), lerp(a.g, b.g, localT), lerp(a.b, b.b, localT));
    }

    // compute thumb position from current playerColor by searching for nearest t
    function colorToT(hex) {
        // brute-force sample to find best match
        let bestT = 0, bestD = Infinity;
        for (let s = 0; s <= 100; s++) {
            const t = s / 100;
            const samp = hexToRgb(samplePalette(t));
            const target = hexToRgb(hex);
            const d = Math.pow(samp.r - target.r, 2) + Math.pow(samp.g - target.g, 2) + Math.pow(samp.b - target.b, 2);
            if (d < bestD) { bestD = d; bestT = t; }
        }
        return bestT;
    }

    const thumbT = colorToT(playerColor || AVAILABLE_COLORS[0]);
    const thumbX = sliderX + Math.max(0, Math.min(1, thumbT)) * sliderW;
    const thumbY = sliderY + sliderH / 2;

    // thumb halo
    ctx.beginPath();
    ctx.arc(thumbX, thumbY, 12, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();

    // thumb inner circle (current color)
    ctx.beginPath();
    ctx.arc(thumbX, thumbY, 8, 0, Math.PI * 2);
    ctx.fillStyle = playerColor || samplePalette(thumbT);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // save slider bounds for input handling
    ctx._skinColorSlider = { x: sliderX, y: sliderY, w: sliderW, h: sliderH };
    const btn = SKIN_MENU_BUTTONS.back; ctx.fillStyle = btn.color; ctx.fillRect(btn.x, btn.y, btn.w, btn.h); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(btn.x, btn.y, btn.w, btn.h); ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI"; ctx.fillText(btn.label, btn.x + btn.w/2, btn.y + 25); ctx.textAlign = "start"; 
}

function drawModMenu() {
    if (!isModMenuOpen) return;
    const vWidth = canvas.width / renderScale; const vHeight = canvas.height / renderScale;
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)"; ctx.fillRect(0, 0, vWidth, vHeight);
    const menuW = 300, menuH = 350; const menuX = (vWidth - menuW) / 2, menuY = (vHeight - menuH) / 2;
    ctx.fillStyle = "#222"; ctx.fillRect(menuX, menuY, menuW, menuH); ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 3; ctx.strokeRect(menuX, menuY, menuW, menuH);
    ctx.fillStyle = "white"; ctx.font = "bold 24px Segoe UI"; ctx.textAlign = "center"; ctx.fillText("MOD MENU", vWidth/2, menuY + 40);
    const drawCheckbox = (label, val, x, y) => {
        ctx.fillStyle = val ? "#00FF00" : "#555"; ctx.fillRect(x, y, 20, 20); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(x, y, 20, 20);
        if(val) { ctx.fillStyle = "#000"; ctx.fillRect(x+5, y+5, 10, 10); }
        ctx.fillStyle = "white"; ctx.font = "18px Segoe UI"; ctx.textAlign = "left"; ctx.fillText(label, x + 30, y + 16);
    };
    drawCheckbox("Noclip", MODS.noclip, menuX + 20, menuY + 60);
    drawCheckbox("Show Hitboxes", MODS.showHitboxes, menuX + 20, menuY + 100);
    drawCheckbox("Low Gravity", MODS.lowGravity, menuX + 20, menuY + 140);
    ctx.fillStyle = "white"; ctx.fillText("Game Speed: " + MODS.speed + "x", menuX + 20, menuY + 190);
    const drawSpeedBtn = (val, x) => {
        ctx.fillStyle = MODS.speed === val ? "#00FFFF" : "#444"; ctx.fillRect(x, menuY + 200, 40, 30); ctx.strokeRect(x, menuY + 200, 40, 30);
        ctx.fillStyle = MODS.speed === val ? "#000" : "#fff"; ctx.font = "14px Segoe UI"; ctx.textAlign = "center"; ctx.fillText(val + "x", x + 20, menuY + 220);
    };
    drawSpeedBtn(0.5, menuX + 20); drawSpeedBtn(1.0, menuX + 70); drawSpeedBtn(1.5, menuX + 120); drawSpeedBtn(2.0, menuX + 170);
    ctx.fillStyle = "#ff4444"; ctx.fillRect(menuX + menuW - 30, menuY + 10, 20, 20); ctx.fillStyle = "white"; ctx.font = "bold 16px Arial"; ctx.textAlign = "center"; ctx.fillText("X", menuX + menuW - 20, menuY + 25);
    ctx.fillStyle = "#aaa"; ctx.font = "italic 14px Segoe UI"; ctx.fillText("Press TAB to toggle menu", vWidth/2, menuY + menuH - 15); ctx.textAlign = "start";
}

// Pause menu rendering
function drawPauseMenu() {
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, vWidth, vHeight);
    
    const w = 360, h = 300, x = (vWidth - w) / 2, y = (vHeight - h) / 2;
    ctx.fillStyle = "#1a1a1a"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "white"; ctx.font = "bold 28px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("PAUSED", vWidth/2, y + 40);

    const drawPBtn = (btn) => {
        ctx.fillStyle = btn.color; ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
        ctx.fillStyle = (btn.color === '#444' ? "#fff" : "#000"); ctx.font = "bold 18px Segoe UI";
        ctx.fillText(btn.label, btn.x + btn.w/2, btn.y + 26);
    };

    drawPBtn(PAUSE_BUTTONS.resume);
    // Practice Mode button is shown directly under Resume (matches PAUSE_BUTTONS.practice coords set during resize)
    drawPBtn(PAUSE_BUTTONS.practice);
    if (isEditable) drawPBtn(PAUSE_BUTTONS.edit);
    drawPBtn(PAUSE_BUTTONS.mods);
    drawPBtn(PAUSE_BUTTONS.menu);

    ctx.fillStyle = "#aaa"; ctx.font = "12px Segoe UI"; 
    ctx.fillText("Pause button or ` to resume", vWidth/2, y + h - 15);
    ctx.textAlign = "start";
}

/* New: Draw overlay menu for death / level complete (won) states */
function drawDeathMenu() {
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, vWidth, vHeight);

    const w = 420, h = 240, x = (vWidth - w) / 2, y = (vHeight - h) / 2;
    ctx.fillStyle = "#111"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "white"; ctx.font = "bold 28px Segoe UI"; ctx.textAlign = "center";
    const title = (gameState === 'won') ? "LEVEL COMPLETE!" : "YOU DIED";
    ctx.fillText(title, vWidth/2, y + 48);

    // Show attempts / coins
    ctx.fillStyle = "#ccc"; ctx.font = "16px Segoe UI";
    ctx.fillText(`Attempts: ${attempts}   Coins: ${coinsCollected}`, vWidth/2, y + 80);

    // Buttons layout
    const btnW = 140, btnH = 44;
    const bx = x + 30;

    // Edit / Retry / Menu
    const editBtn = DEATH_BUTTONS.edit;
    editBtn.x = bx; editBtn.y = y + 110; editBtn.w = btnW; editBtn.h = btnH;
    ctx.fillStyle = isEditable ? editBtn.color : "#444"; ctx.fillRect(editBtn.x, editBtn.y, editBtn.w, editBtn.h);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(editBtn.x, editBtn.y, editBtn.w, editBtn.h);
    ctx.fillStyle = "#000"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(editBtn.label, editBtn.x + editBtn.w/2, editBtn.y + 28);

    const retryX = bx + btnW + 20;
    ctx.fillStyle = "#00FF00";
    ctx.fillRect(retryX, editBtn.y, btnW, btnH);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(retryX, editBtn.y, btnW, btnH);
    ctx.fillStyle = "#000"; ctx.fillText("RETRY", retryX + btnW/2, editBtn.y + 28);

    const menuX = retryX + btnW + 20;
    const menuBtn = DEATH_BUTTONS.menu;
    menuBtn.x = menuX; menuBtn.y = editBtn.y; menuBtn.w = btnW; menuBtn.h = btnH;
    ctx.fillStyle = menuBtn.color; ctx.fillRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h);
    ctx.fillStyle = "#fff"; ctx.fillText(menuBtn.label, menuBtn.x + menuBtn.w/2, menuBtn.y + 28);

    // Small hint
    ctx.fillStyle = "#aaa"; ctx.font = "12px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(isPlayTesting ? "Edit returns to the editor." : "Play to test published/custom levels.", vWidth/2, y + h - 20);

    ctx.textAlign = "start";
}

/**
 * Remade GD-Style Progress Bar
 */
function drawGDProgressBar(ctx, vWidth, progress) {
    const vHeight = canvas.height / renderScale;
    const barW = 300;
    const barH = 12;
    const x = (vWidth - barW) / 2;
    const y = 15;

    // Outer Glow / Shadow
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = "rgba(0,0,0,0.5)";

    // Background bar
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    // use helper to draw rounded rect
    roundRect(ctx, x, y, barW, barH, 4, true, true);

    // Progress fill (Cyan)
    if (progress > 0) {
        ctx.fillStyle = "#00FFFF";
        const fillW = Math.max(4, barW * progress);
        roundRect(ctx, x + 2, y + 2, Math.max(4, fillW - 4), barH - 4, 2, true, false);
    }

    // Percentage Text
    ctx.shadowBlur = 4;
    ctx.shadowColor = "black";
    ctx.fillStyle = "white";
    ctx.font = "bold 14px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(Math.floor(progress * 100) + "%", x + barW / 2, y + barH + 16);
    
    // --- MULTIPLAYER PROGRESS MARKERS ---
    if (MODS.multiplayer) {
        (function drawPeerProgress() {
            if (!currentUser) return;
            let myLevelId = "none";
            if (isPlayTesting) myLevelId = "playtest_" + currentUser.username;
            else if (selectedLevelIndex === -2 && selectedOnlineLevel) myLevelId = "online_" + selectedOnlineLevel.id;
            else if (selectedLevelIndex >= 0) myLevelId = "main_" + selectedLevelIndex;

            for (const peerId in room.peers) {
                if (peerId === room.clientId) continue;
                const pData = room.presence[peerId];
                if (!pData || pData.levelId !== myLevelId) continue;
                
                const peerProg = pData.progress || 0;
                const markerX = x + (barW * peerProg);
                
                ctx.fillStyle = pData.color || "#fff";
                ctx.beginPath();
                ctx.arc(markerX, y + barH / 2, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = "white";
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        })();
    }

    ctx.restore();
}

/* Draw the global music modal as a top overlay so it never goes behind UI.
   This function is invoked after the main draw so the modal always renders on top. */
function drawMusicModal() {
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const mw = 440, mh = 300, mx = (vWidth - mw) / 2, my = (vHeight - mh) / 2;
    ctx.fillStyle = "rgba(0,0,0,0.95)"; ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = "#00FFFF"; ctx.lineWidth = 3; ctx.strokeRect(mx, my, mw, mh);
    
    ctx.fillStyle = "white"; ctx.font = "bold 24px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("SELECT MUSIC", vWidth/2, my + 40);

    // IMPORT button (left) - opens file picker
    ctx.fillStyle = "#2E8B57"; ctx.fillRect(mx + 12, my + 12, 86, 30);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(mx + 12, my + 12, 86, 30);
    ctx.fillStyle = "white"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("IMPORT FILE", mx + 12 + 43, my + 12 + 18);

    // Close X button
    ctx.fillStyle = "#ff4444"; ctx.fillRect(mx + mw - 40, my + 10, 30, 30);
    ctx.fillStyle = "white"; ctx.font = "bold 16px Arial"; ctx.fillText("X", mx + mw - 25, my + 31);

    // Render the list with scroll offset so it can be scrolled
    const rowHeight = 50;
    const listTop = my + 70 - musicModalScroll;
    const listVisibleTop = my;
    const listVisibleBottom = my + mh;
    for (let i = 0; i < MUSIC_LIST.length; i++) {
        const rowY = listTop + i * rowHeight;
        // Skip rendering rows outside modal visible area (small optimization)
        if (rowY + 30 < listVisibleTop || rowY - 20 > listVisibleBottom) continue;

        const isSelected = (i === selectedMusicIndex);
        ctx.fillStyle = isSelected ? "rgba(0, 255, 255, 0.1)" : "rgba(255,255,255,0.05)";
        ctx.fillRect(mx + 10, rowY - 20, mw - 20, 40);

        ctx.fillStyle = isSelected ? "#00FFFF" : "white";
        ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "left";
        let displayName = MUSIC_LIST[i].name;
        if (displayName.length > 28) displayName = displayName.substring(0, 25) + "...";
        ctx.fillText(displayName, mx + 20, rowY + 5);

        // Play Preview Button
        ctx.fillStyle = "#4682B4"; ctx.fillRect(mx + 280, rowY - 15, 60, 30);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(mx + 280, rowY - 15, 60, 30);
        ctx.fillStyle = "white"; ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("PLAY", mx + 310, rowY + 5);

        // Use Button
        ctx.fillStyle = "#2E8B57"; ctx.fillRect(mx + 350, rowY - 15, 60, 30);
        ctx.strokeRect(mx + 350, rowY - 15, 60, 30);
        ctx.fillStyle = "white"; ctx.fillText("USE", mx + 380, rowY + 5);
    }

    // Clamp scroll to content bounds so it never goes out of range (in case window resized)
    {
        const contentH = MUSIC_LIST.length * rowHeight;
        const visibleH = mh - 120; // approx available list height (70 -> mh-10)
        const maxScroll = Math.max(0, contentH - visibleH);
        if (musicModalScroll < 0) musicModalScroll = 0;
        if (musicModalScroll > maxScroll) musicModalScroll = maxScroll;
    }
    
    ctx.fillStyle = "#aaa"; ctx.font = "italic 12px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("Selected: " + (MUSIC_LIST[selectedMusicIndex] ? MUSIC_LIST[selectedMusicIndex].name : ""), vWidth/2, my + mh - 20);
}

 // Refactored helper to draw single objects
function drawSingleObject(ctx, obj) {
    ctx.save();
    
    if (obj.rotation) {
        ctx.translate(obj.x + obj.w/2, obj.y + obj.h/2);
        ctx.rotate(obj.rotation * Math.PI / 180);
        ctx.translate(-(obj.x + obj.w/2), -(obj.y + obj.h/2));
    }

    // --- STANDARDIZED PORTAL RENDERING (3 blocks tall; width varies by portal kind) ---
    // Standardizes visual portals to be three tiles tall; gamemode portals are now 1.5 tiles wide and remain centered.
    // Move Trigger (type 71) - editor/visual icon only, actual movement processed in checkTriggers.
    if (obj.type === 71 || obj.type === 72) {
        // Move triggers are owner-only visuals (type 71). Toggle triggers (72) remain visible to all.
        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;

        if (obj.type === 71) {
            // Hide move trigger visuals for non-owners to avoid revealing editor-only mechanics.
            // If canOpenMods is not available yet, assume non-owner (safe default).
            try {
                if (typeof canOpenMods === 'function' && !canOpenMods()) {
                    // draw a tiny subtle marker for non-owners (very faint) so nothing useful is exposed
                    ctx.save();
                    ctx.globalAlpha = 0.05;
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(obj.x + obj.w/2 - 2, obj.y + obj.h/2 - 2, 4, 4);
                    ctx.restore();
                    ctx.restore();
                    return;
                }
            } catch (e) {
                // safe fallback: do not render move trigger for unknown permission state
                ctx.restore();
                return;
            }

            // Owner rendering path
            if (MOVETRIG_IMG && MOVETRIG_IMG.complete && MOVETRIG_IMG.naturalWidth > 0) {
                const drawW = Math.round(obj.w * 1.0);
                const drawH = Math.round(obj.h * 1.0);
                ctx.save();
                ctx.globalAlpha = 0.95;
                ctx.drawImage(MOVETRIG_IMG, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
                ctx.restore();
            } else {
                ctx.fillStyle = '#FF69B4';
                ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
                ctx.fillStyle = '#fff';
                ctx.font = '10px Segoe UI';
                ctx.textAlign = 'center';
                ctx.fillText('MOVE', centerX, centerY + 4);
            }
        } else {
            // toggle trigger rendering (visible to everyone)
            if (TOGGLETRIG_IMG && TOGGLETRIG_IMG.complete && TOGGLETRIG_IMG.naturalWidth > 0) {
                const drawW = Math.round(obj.w * 1.0);
                const drawH = Math.round(obj.h * 1.0);
                ctx.save();
                ctx.globalAlpha = 0.98;
                ctx.drawImage(TOGGLETRIG_IMG, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
                ctx.restore();
            } else {
                ctx.fillStyle = '#FF8C00';
                ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
                ctx.fillStyle = '#fff';
                ctx.font = '10px Segoe UI';
                ctx.textAlign = 'center';
                ctx.fillText('TOGGLE', centerX, centerY + 4);
            }
        }
        ctx.restore();
        return;
    }

    if ([4, 8, 9, 10, 11, 12, 13, 36, 37, 38].includes(obj.type)) {
        const visH = TILE_SIZE * 3;
        // gamemode portals: 8,9,10,11,12,38 -> 1.5 tiles wide; keep others at 2 tiles (preserve gravity/end visuals)
        const gamemodeSet = new Set([8,9,10,11,12,38]);
        const visW = gamemodeSet.has(obj.type) ? TILE_SIZE * 1.5 : TILE_SIZE * 2;
        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;
        const drawX = centerX - visW / 2;
        const drawY = centerY - visH / 2;

        if (obj.type === 36 || obj.type === 37) {
            // draw flip/unflip portals using dedicated gravity portal textures (yellow = flip, blue = unflip)
            const img = (obj.type === 36) ? PORTAL_IMAGES.grav_yellow : PORTAL_IMAGES.grav_blue;
            if (img && img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, drawX, drawY, visW, visH);
            } else {
                // fallback colored rectangle + label
                const isFlip = (obj.type === 36);
                ctx.fillStyle = isFlip ? '#A020F0' : '#00FFFF';
                ctx.globalAlpha = 0.95;
                ctx.fillRect(drawX, drawY, visW, visH);
                ctx.fillStyle = isFlip ? '#FFFFFF' : '#000000';
                ctx.font = "bold 12px Segoe UI";
                ctx.textAlign = "center";
                ctx.fillText(isFlip ? "FLIP" : "UNFL", centerX, centerY + 4);
            }
        } else if (obj.type === 4) {
            // gravity portal (type 4) should use the green gravity portal texture when available
            const img = PORTAL_IMAGES.grav_green;
            if (img && img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, drawX, drawY, visW, visH);
            } else {
                ctx.fillStyle = COLORS.portal; ctx.shadowBlur = 20; ctx.shadowColor = COLORS.portal;
                ctx.fillRect(drawX, drawY, visW, visH);
            }
        } else if (obj.type === 13) {
            ctx.fillStyle = COLORS.endPortal; ctx.shadowBlur = 20; ctx.shadowColor = COLORS.endPortal;
            ctx.fillRect(drawX, drawY, visW, visH);
        } else {
            const portalKey = { 8: 'wave', 9: 'cube', 10: 'ufo', 11: 'ship', 12: 'ball', 38: 'swing' }[obj.type];
            const img = PORTAL_IMAGES[portalKey];
            const col = { 8: COLORS.wavePortal, 9: COLORS.cubePortal, 10: COLORS.ufoPortal, 11: COLORS.shipPortal, 12: COLORS.ballPortal, 38: COLORS.swingPortal }[obj.type] || '#FFFFFF';
            
            ctx.save();
            if (img && img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, drawX, drawY, visW, visH);
            } else {
                ctx.fillStyle = col;
                ctx.fillRect(drawX, drawY, visW, visH);
                ctx.strokeStyle = '#fff';
                ctx.strokeRect(drawX, drawY, visW, visH);
            }
            ctx.restore();
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1.0;
        ctx.restore();
        return;
    }

    if (obj.type === 1 || obj.type === 33 || obj.type === 34 || obj.type === 35 || (obj.type >= 63 && obj.type <= 70) || obj.type === 73 || obj.type === 74) { 
        let targetImg = BLOCK_IMG;
        if (obj.type === 33) targetImg = BLOCK_IMG_8;
        if (obj.type === 34) targetImg = BLOCK_IMG_6;
        if (obj.type === 35) targetImg = BLOCK_IMG_7;
        if (obj.type === 63) targetImg = BLOCK_IMG_02;
        if (obj.type === 64) targetImg = BLOCK_IMG_03;
        if (obj.type === 65) targetImg = BLOCK_IMG_04;
        if (obj.type === 66) targetImg = BLOCK_IMG_F01;
        if (obj.type === 67) targetImg = BLOCK_IMG_F02;
        if (obj.type === 68) targetImg = BLOCK_IMG_F03;
        if (obj.type === 69) targetImg = BLOCK_IMG_F06;
        if (obj.type === 70) targetImg = BLOCK_IMG_F07;
        if (obj.type === 73) targetImg = BLOCK_IMG_SLAB;
        if (obj.type === 74) targetImg = BLOCK_IMG_WHITE;

        // Draw textured block using BLOCK_IMG when available, otherwise fallback to solid fill
        if (typeof targetImg !== 'undefined' && targetImg.complete && targetImg.naturalWidth > 0) {
            // Force the block texture to draw exactly at the block's tile size so Slab and other textured blocks
            // never render oversized; this ensures consistent collision vs visual sizing.
            ctx.drawImage(targetImg, obj.x, obj.y, obj.w, obj.h);
            if (obj.type === 1) {
                // subtle inner sheen for standard blocks
                ctx.fillStyle = 'rgba(0, 255, 255, 0.06)';
                ctx.fillRect(obj.x + 4, obj.y + 4, obj.w - 8, obj.h - 8);
            }
        } else {
            // fallback solid block
            ctx.fillStyle = COLORS.block; ctx.strokeStyle = COLORS.blockBorder; ctx.lineWidth = 2;
            ctx.fillRect(obj.x, obj.y, obj.w, obj.h); ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
            ctx.fillStyle = 'rgba(0, 255, 255, 0.1)'; ctx.fillRect(obj.x + 5, obj.y + 5, obj.w - 10, obj.h - 10);
        }
    }
    // Glass block - semi transparent with inner shine
    else if (obj.type === 25) {
        ctx.fillStyle = COLORS.glass; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
        // inner beveled highlight
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(obj.x + 4, obj.y + 4, obj.w - 8, obj.h - 8);
        ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
    }
    // Metal block - solid with subtle specular lines
    else if (obj.type === 26) {
        ctx.fillStyle = COLORS.metal; ctx.strokeStyle = '#BCC6CC'; ctx.lineWidth = 2;
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h); ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(obj.x + 4, obj.y + 6); ctx.lineTo(obj.x + obj.w - 4, obj.y + 6);
        ctx.moveTo(obj.x + 4, obj.y + obj.h - 6); ctx.lineTo(obj.x + obj.w - 4, obj.y + obj.h - 6);
        ctx.stroke();
    }
    // Brick block - textured with mortar lines
    else if (obj.type === 27) {
        ctx.fillStyle = COLORS.brick; ctx.strokeStyle = '#5A1F1F'; ctx.lineWidth = 2;
        ctx.fillRect(obj.x, obj.y, obj.w, obj.h); ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
        // simple brick pattern
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        const bw = Math.floor(obj.w / 4);
        const bh = Math.floor(obj.h / 3);
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 4; c++) {
                const offset = (r % 2 === 1) ? bw/2 : 0;
                const bx = obj.x + c * bw - offset;
                const by = obj.y + r * bh;
                ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
            }
        }
        // mortar lines
        ctx.strokeStyle = '#7A3A3A'; ctx.lineWidth = 1;
        for (let r = 1; r < 3; r++) {
            ctx.beginPath(); ctx.moveTo(obj.x, obj.y + r * bh); ctx.lineTo(obj.x + obj.w, obj.y + r * bh); ctx.stroke();
        }
        for (let c = 1; c < 4; c++) {
            ctx.beginPath(); ctx.moveTo(obj.x + c * bw, obj.y, ); ctx.lineTo(obj.x + c * bw, obj.y + obj.h); ctx.stroke();
        }
    }
    // Slopes
    else if (obj.type === 31) { // Slope Up /
        if (SLOPE_IMG.complete && SLOPE_IMG.naturalWidth > 0) {
            ctx.drawImage(SLOPE_IMG, obj.x, obj.y, obj.w, obj.h);
        } else {
            ctx.fillStyle = COLORS.block; ctx.strokeStyle = COLORS.blockBorder; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(obj.x, obj.y + obj.h);
            ctx.lineTo(obj.x + obj.w, obj.y);
            ctx.lineTo(obj.x + obj.w, obj.y + obj.h);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        }
    }
    else if (obj.type === 32) { // Slope Down \
        if (SLOPE_IMG.complete && SLOPE_IMG.naturalWidth > 0) {
            ctx.save();
            ctx.translate(obj.x + obj.w / 2, obj.y + obj.h / 2);
            ctx.scale(-1, 1); // Flip horizontally for "Down" slope orientation
            ctx.drawImage(SLOPE_IMG, -obj.w / 2, -obj.h / 2, obj.w, obj.h);
            ctx.restore();
        } else {
            ctx.fillStyle = COLORS.block; ctx.strokeStyle = COLORS.blockBorder; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(obj.x, obj.y + obj.h);
            ctx.lineTo(obj.x, obj.y);
            ctx.lineTo(obj.x + obj.w, obj.y + obj.h);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
        }
    }
    else if (obj.type === 2) { 
        // textured spike (single spike) - use preloaded image when available, otherwise fallback to vector
        if (typeof SPIKE_IMG !== 'undefined' && SPIKE_IMG.complete && SPIKE_IMG.naturalWidth > 0) {
            // Draw the spike image to fill the object's bounding box (maintain aspect by fitting width)
            const iw = SPIKE_IMG.naturalWidth, ih = SPIKE_IMG.naturalHeight;
            // scale to fit width and preserve aspect
            const scale = obj.w / iw;
            const drawW = iw * scale;
            const drawH = ih * scale;
            const dx = obj.x;
            const dy = obj.y + obj.h - drawH; // align bottom
            ctx.drawImage(SPIKE_IMG, dx, dy, drawW, drawH);
        } else {
            ctx.fillStyle = COLORS.spike; ctx.beginPath();
            ctx.moveTo(obj.x, obj.y + obj.h); ctx.lineTo(obj.x + obj.w / 2, obj.y); ctx.lineTo(obj.x + obj.w, obj.y + obj.h);
            ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
        }
    }
    // Tall/Large Spike
    else if (obj.type === 28) {
        // textured tall spike - reuse same spike texture stretched vertically to give tall visual
        if (typeof SPIKE_IMG !== 'undefined' && SPIKE_IMG.complete && SPIKE_IMG.naturalWidth > 0) {
            const iw = SPIKE_IMG.naturalWidth, ih = SPIKE_IMG.naturalHeight;
            // stretch slightly taller while keeping width fit
            const scaleW = obj.w / iw;
            const drawW = iw * scaleW;
            const drawH = ih * scaleW * 1.9; // taller multiplier for tall spike
            const dx = obj.x;
            const dy = obj.y + obj.h - drawH; // align bottom
            ctx.drawImage(SPIKE_IMG, dx, dy, drawW, drawH);
            // subtle overlay to keep contrast
            ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(obj.x + obj.w*0.12, obj.y + obj.h*0.45, obj.w*0.76, obj.h*0.45);
        } else {
            ctx.fillStyle = COLORS.spike; ctx.beginPath();
            ctx.moveTo(obj.x + obj.w * 0.1, obj.y + obj.h);
            ctx.lineTo(obj.x + obj.w / 2, obj.y - obj.h * 0.35);
            ctx.lineTo(obj.x + obj.w * 0.9, obj.y + obj.h);
            ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
            // inner shadow for depth
            ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(obj.x + obj.w*0.15, obj.y + obj.h*0.5, obj.w*0.7, obj.h*0.45);
        }
    }
    // Double-row Spike (two small spike points)
    else if (obj.type === 29) {
        // render two narrow spike textures side-by-side if available, otherwise fallback to vector
        if (typeof SPIKE_IMG !== 'undefined' && SPIKE_IMG.complete && SPIKE_IMG.naturalWidth > 0) {
            const iw = SPIKE_IMG.naturalWidth, ih = SPIKE_IMG.naturalHeight;
            const singleW = obj.w * 0.5;
            const scale = singleW / iw;
            const drawW = iw * scale;
            const drawH = ih * scale;
            // left spike
            const lx = obj.x;
            const ly = obj.y + obj.h - drawH;
            ctx.drawImage(SPIKE_IMG, lx, ly, drawW, drawH);
            // right spike
            const rx = obj.x + obj.w * 0.5;
            const ry = obj.y + obj.h - drawH;
            ctx.drawImage(SPIKE_IMG, rx, ry, drawW, drawH);
        } else {
            ctx.fillStyle = COLORS.spike;
            // left spike
            ctx.beginPath();
            ctx.moveTo(obj.x, obj.y + obj.h);
            ctx.lineTo(obj.x + obj.w * 0.25, obj.y + obj.h * 0.25);
            ctx.lineTo(obj.x + obj.w * 0.5, obj.y + obj.h);
            ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
            // right spike
            ctx.beginPath();
            ctx.moveTo(obj.x + obj.w * 0.5, obj.y + obj.h);
            ctx.lineTo(obj.x + obj.w * 0.75, obj.y + obj.h * 0.25);
            ctx.lineTo(obj.x + obj.w, obj.y + obj.h);
            ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
        }
    }
    // Rotating saw hazard (new type 30) - uses SAW_IMG texture and rotates quickly
    else if (obj.type === 30) {
        ctx.save();
        // ensure each saw has a current angle for animation
        const angle = (obj._angle || 0);
        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;
        ctx.translate(centerX, centerY);
        ctx.rotate(angle);
        // draw image if loaded, otherwise fallback to a circular saw graphic
        if (typeof SAW_IMG !== 'undefined' && SAW_IMG.complete && SAW_IMG.naturalWidth > 0) {
            // fit image into object's box while preserving its aspect ratio
            const drawSize = Math.max(obj.w, obj.h) * 1.2;
            ctx.drawImage(SAW_IMG, -drawSize/2, -drawSize/2, drawSize, drawSize);
        } else {
            // fallback vector saw: toothed circle
            const r = Math.max(obj.w, obj.h) / 2;
            // teeth
            ctx.fillStyle = '#ccc';
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                const x1 = Math.cos(a) * (r * 0.9);
                const y1 = Math.sin(a) * (r * 0.9);
                const x2 = Math.cos(a + 0.08) * r;
                const y2 = Math.sin(a + 0.08) * r;
                ctx.beginPath();
                ctx.moveTo(0,0);
                ctx.lineTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.closePath();
                ctx.fill();
            }
            // inner disc
            ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(0,0,r*0.6,0,Math.PI*2); ctx.fill();
            ctx.fillStyle = '#999'; ctx.beginPath(); ctx.arc(0,0,r*0.25,0,Math.PI*2); ctx.fill();
        }
        ctx.restore();
    }
    else if ([3, 15, 16, 17, 18, 19].includes(obj.type)) {
        // Use preset orb textures when available; fall back to the vector orb rendering if texture missing.
        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;
        const tex = ORB_TEXTURES[obj.type] || null;

        // Pulse to make the orb feel alive
        const pulse = 1.0 + Math.cos(frameCount * 0.12 + (obj.x + obj.y) * 0.001) * 0.06;
        const baseSize = Math.max(12, Math.min(obj.w, 18));
        const drawSize = Math.round(baseSize * pulse);

        // Ensure each orb has a runtime angle for textured rotation (only used for green(17) and black(19))
        if (typeof obj._angle === 'undefined') obj._angle = 0;

        if (tex && tex.complete && tex.naturalWidth > 0) {
            // Draw orb texture centered without extra glow/shine and at double visual size, optionally rotated for type 17 and 19.
            const finalSize = Math.round(drawSize * 2);
            if (obj.type === 17 || obj.type === 19) {
                // rotate around center by per-object angle
                ctx.save();
                ctx.translate(centerX, centerY);
                ctx.rotate(obj._angle || 0);
                ctx.drawImage(tex, -finalSize / 2, -finalSize / 2, finalSize, finalSize);
                ctx.restore();
            } else {
                ctx.drawImage(tex, centerX - finalSize / 2, centerY - finalSize / 2, finalSize, finalSize);
            }
        } else {
            // fallback vector orb without glow/shine and drawn at twice the usual radius
            let col = COLORS.orb;
            if (obj.type === 15) col = COLORS.orbPurple;
            if (obj.type === 16) col = COLORS.orbRed;
            if (obj.type === 17) col = COLORS.orbGreen;
            if (obj.type === 18) col = COLORS.orbBlue;
            if (obj.type === 19) col = COLORS.orbBlack;

            const baseRadius = Math.max(10, Math.min(obj.w, 14)) * pulse;
            const radius = baseRadius * 2; // twice as big

            // For rotating vector fallback: draw a textured-looking rotated rectangle clipped to a circle for types 17 & 19
            if ((obj.type === 17 || obj.type === 19)) {
                // create offscreen canvas for rotated fallback
                const finalSize = Math.round(radius * 2.2);
                const off = document.createElement('canvas');
                off.width = finalSize; off.height = finalSize;
                const octx = off.getContext('2d');

                octx.save();
                // simple pattern: diagonal lines to suggest rotation
                octx.translate(finalSize/2, finalSize/2);
                octx.rotate(obj._angle || 0);
                octx.fillStyle = col;
                octx.fillRect(-finalSize/2, -finalSize/2, finalSize, finalSize);
                octx.strokeStyle = 'rgba(255,255,255,0.06)';
                octx.lineWidth = 2;
                for (let i = -finalSize; i < finalSize; i += 8) {
                    octx.beginPath();
                    octx.moveTo(i, -finalSize);
                    octx.lineTo(i + finalSize, finalSize);
                    octx.stroke();
                }
                octx.restore();

                // mask to circle
                const mask = document.createElement('canvas');
                mask.width = finalSize; mask.height = finalSize;
                const mctx = mask.getContext('2d');
                mctx.fillStyle = '#000';
                mctx.beginPath();
                mctx.arc(finalSize/2, finalSize/2, finalSize/2, 0, Math.PI*2);
                mctx.fill();

                // apply mask
                octx.globalCompositeOperation = 'destination-in';
                octx.drawImage(mask, 0, 0);

                ctx.drawImage(off, centerX - finalSize/2, centerY - finalSize/2, finalSize, finalSize);

                // thin rim
                ctx.save();
                ctx.strokeStyle = 'rgba(255,255,255,0.06)';
                ctx.lineWidth = Math.max(1, radius * 0.04);
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius + 1, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            } else {
                // non-rotating fallback orb drawing (unchanged)
                ctx.save();
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                ctx.save();
                ctx.strokeStyle = 'rgba(255,255,255,0.06)';
                ctx.lineWidth = Math.max(1, radius * 0.04);
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius + 1, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    else if (obj.type === 14) {
        // Color Trigger Graphic (marker) + infinite vertical activation line
        // Render the trigger visual for all players (so creators and players both see it).
        const cx = obj.x + obj.w/2;

        // Draw the faint vertical guide line (large span so it appears infinite in world space)
        ctx.save();
        ctx.strokeStyle = (obj.triggerColor || COLORS.colorTrigger);
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.16;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(cx, -10000);
        ctx.lineTo(cx, 10000);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1.0;
        ctx.restore();

        // Draw the trigger orb marker at the object's position (visible to everyone)
        ctx.fillStyle = obj.triggerColor || COLORS.colorTrigger;
        ctx.shadowBlur = 10; ctx.shadowColor = obj.triggerColor || COLORS.colorTrigger;
        ctx.beginPath(); ctx.arc(cx, obj.y + obj.h/2, 15, 0, Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = "10px Arial"; ctx.textAlign = "center";
        ctx.fillText("COL", cx, obj.y + obj.h/2 + 4);
        ctx.shadowBlur = 0;

        // Draw a thin solid activation line centered at the same x for readability
        ctx.save();
        ctx.strokeStyle = (obj.triggerColor || COLORS.colorTrigger);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, -10000);
        ctx.lineTo(cx, 10000);
        ctx.stroke();
        ctx.restore();
    }

    else if (obj.type === 5) {
        // Use the preloaded PAD_IMG texture when available; otherwise fall back to the vector semicircle pad.
        // Render the pad slightly taller and a bit less wide than the default block proportions, aligned to the bottom.
        const centerX = obj.x + obj.w/2;
        const bottomY = obj.y + obj.h;
        if (typeof PAD_IMG !== 'undefined' && PAD_IMG.complete && PAD_IMG.naturalWidth > 0) {
            // Draw the pad texture slightly narrower (≈86% width) and slightly taller (≈18% height of block).
            const drawW = Math.max(12, Math.round(obj.w * 0.86)); // a bit less wide
            const drawH = Math.max(6, Math.round(obj.h * 0.18));  // slightly taller than previous 1/8
            ctx.save();
            ctx.globalAlpha = 0.98;
            // translate so the texture sits flush with the bottom of the block
            ctx.translate(centerX - drawW/2, bottomY - drawH);
            ctx.drawImage(PAD_IMG, 0, 0, drawW, drawH);
            ctx.restore();
            // subtle white strip on top of the pad; scaled relative to the (now slightly larger) drawH
            ctx.fillStyle = "rgba(255,255,255,0.08)";
            ctx.fillRect(obj.x + (obj.w - drawW)/2 + 5, bottomY - Math.max(3, Math.round(drawH * 0.18)), drawW - 10, Math.max(2, Math.round(drawH * 0.15)));
        } else {
            // fallback vector pad (semicircle) scaled to the new slightly taller height
            ctx.fillStyle = COLORS.pad; ctx.shadowBlur = 10; ctx.shadowColor = COLORS.pad;
            const fallbackRadius = Math.max(6, Math.round(obj.h * 0.18)); // match new ~18% height
            ctx.beginPath();
            ctx.arc(centerX, bottomY, fallbackRadius, Math.PI, 0);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#fff";
            // thin highlight rectangle matching new pad height and narrower width
            const highlightW = Math.max(4, Math.round(obj.w * 0.86)) - 10;
            ctx.fillRect(centerX - highlightW/2, bottomY - Math.max(2, Math.round(fallbackRadius * 0.5)), highlightW, Math.max(1, Math.round(fallbackRadius * 0.35)));
        }
    }
    else if (obj.type === 6) {
        // Always draw the animated coin GIF (keeps looping) when available.
        // The hidden DOM img appended earlier ensures GIF frames advance; drawing it each frame into canvas
        // will present the current animated frame.
        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;
        const baseSize = Math.min(40, Math.max(20, Math.round(obj.w * 0.8)));
        if (COIN_IMG && COIN_IMG.complete && COIN_IMG.naturalWidth > 0) {
            ctx.save();
            // gentle pulse to make coin feel alive
            const pulse = 1.0 + Math.sin(frameCount * 0.12 + (obj.x + obj.y) * 0.001) * 0.055;
            const size = Math.round(baseSize * pulse);
            ctx.translate(centerX, centerY);
            ctx.shadowBlur = 14;
            ctx.shadowColor = COLORS.coin;
            ctx.drawImage(COIN_IMG, -size/2, -size/2, size, size);
            ctx.restore();
        } else {
            // fallback vector coin if image not loaded
            ctx.fillStyle = COLORS.coin; ctx.shadowBlur = 15; ctx.shadowColor = COLORS.coin;
            ctx.beginPath(); ctx.arc(centerX, centerY, baseSize/2, 0, Math.PI*2); ctx.fill();
            ctx.strokeStyle = "#B8860B"; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = "#B8860B"; ctx.font = "bold 20px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText("$", centerX, centerY + 2);
            ctx.shadowBlur = 0;
        }
    }
    else if (obj.type === 55) {
        // Start position trigger - visual only, determines spawn point
        const cx = obj.x + obj.w / 2;
        const baseY = obj.y + obj.h;
        // flag pole
        ctx.strokeStyle = '#003300';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, obj.y);
        ctx.lineTo(cx, baseY);
        ctx.stroke();
        // flag
        ctx.fillStyle = '#00FF66';
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#00FF66';
        ctx.beginPath();
        ctx.moveTo(cx, obj.y + 6);
        ctx.lineTo(cx + obj.w * 0.8, obj.y + obj.h * 0.25);
        ctx.lineTo(cx, obj.y + obj.h * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        // label
        ctx.fillStyle = '#fff';
        ctx.font = "12px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText("START", cx, obj.y + obj.h * 0.7 + 4);
    }
    else if (obj.type === 7) {
        // Half-block spike: prefer the dedicated half-spike texture, drawn to be half the block's height.
        if (typeof SPIKE_HALF_IMG !== 'undefined' && SPIKE_HALF_IMG.complete && SPIKE_HALF_IMG.naturalWidth > 0) {
            // Draw the half-spike texture to fit the object's width and half its height, aligned to the bottom.
            const drawW = Math.max(8, Math.round(obj.w));
            const drawH = Math.max(8, Math.round(obj.h * 0.5)); // half-block tall
            const dx = Math.round(obj.x);
            const dy = Math.round(obj.y + obj.h - drawH); // align to bottom
            ctx.drawImage(SPIKE_HALF_IMG, dx, dy, drawW, drawH);

            // Removed rectangular stroke overlay to avoid an unwanted outline; texture alone provides the visual.
        } else {
            // Fallback vector half-spike if texture unavailable
            ctx.fillStyle = COLORS.spike;
            ctx.beginPath();
            ctx.moveTo(obj.x + 5, obj.y + obj.h);
            ctx.lineTo(obj.x + obj.w / 2, obj.y + obj.h / 2);
            ctx.lineTo(obj.x + obj.w - 5, obj.y + obj.h);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
    else if (obj.type >= 20 && obj.type <= 24) { // SPEED PORTALS (use dedicated images when available)
        const key = String(obj.type);
        const img = SPEED_PORTAL_IMAGES[key];
        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;

        // If we have a texture for this speed portal, draw it centered at the texture's native size.
        // This makes the portal visuals exactly match their source image dimensions, now halved.
        if (img && img.complete && img.naturalWidth > 0) {
            // draw a smaller, scaled-down version of the speed portal icon so textures are less dominant
            // scale factor chosen to make icons noticeably smaller but still readable
            const SCALE_FACTOR = 0.45;
            const drawW = Math.round(img.naturalWidth * SCALE_FACTOR);
            const drawH = Math.round(img.naturalHeight * SCALE_FACTOR);
            ctx.save();
            ctx.shadowBlur = 14;
            let col = COLORS.speedNormal;
            if (obj.type === 20) col = COLORS.speedSlow;
            else if (obj.type === 22) col = COLORS.speedFast;
            else if (obj.type === 23) col = COLORS.speedFaster;
            else if (obj.type === 24) col = COLORS.speedFastest;
            ctx.shadowColor = col;
            // center the icon using the scaled size so it fits neatly inside the portal bounds
            ctx.drawImage(img, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
            ctx.restore();
        } else {
            // Fallback graphic (keeps previous chevron look)
            let col = COLORS.speedNormal;
            if (obj.type === 20) col = COLORS.speedSlow;
            if (obj.type === 22) col = COLORS.speedFast;
            if (obj.type === 23) col = COLORS.speedFaster;
            if (obj.type === 24) col = COLORS.speedFastest;

            ctx.fillStyle = col; ctx.shadowBlur = 10; ctx.shadowColor = col;
            ctx.beginPath();
            // Chevron shape
            ctx.moveTo(obj.x + 10, obj.y + 5);
            ctx.lineTo(obj.x + 30, obj.y + 20);
            ctx.lineTo(obj.x + 10, obj.y + 35);
            ctx.lineTo(obj.x + 15, obj.y + 20);
            ctx.fill();

            if (obj.type === 20) { /* slow - single */ }
            else if (obj.type >= 22) {
                ctx.beginPath();
                ctx.moveTo(obj.x - 5, obj.y + 5);
                ctx.lineTo(obj.x + 15, obj.y + 20);
                ctx.lineTo(obj.x - 5, obj.y + 35);
                ctx.lineTo(obj.x, obj.y + 20);
                ctx.fill();
            }
            if (obj.type >= 23) {
                ctx.beginPath();
                ctx.moveTo(obj.x - 20, obj.y + 5);
                ctx.lineTo(obj.x, obj.y + 20);
                ctx.lineTo(obj.x - 20, obj.y + 35);
                ctx.lineTo(obj.x - 15, obj.y + 20);
                ctx.fill();
            }
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
            ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
            ctx.shadowBlur = 0;
        }
    }

    // Decorations: draw image if mapped (purely visual, no hitbox)
    else if (obj.type === 60 || obj.type === 61 || obj.type === 62) {
        // Render purely decorative block textures (non-collidable)
        let img = null;
        if (obj.type === 60) img = BLOCK_IMG_5;
        else if (obj.type === 61) img = BLOCK_IMG_9;
        else if (obj.type === 62) img = BLOCK_IMG_6767;

        const centerX = obj.x + obj.w / 2;
        const centerY = obj.y + obj.h / 2;
        if (img && img.complete && img.naturalWidth > 0) {
            const iw = img.naturalWidth, ih = img.naturalHeight;
            const scale = Math.max(obj.w / iw, obj.h / ih);
            const drawW = Math.round(iw * scale);
            const drawH = Math.round(ih * scale);
            const dx = Math.round(centerX - drawW / 2);
            const dy = Math.round(centerY - drawH / 2);
            ctx.save();
            ctx.globalAlpha = 0.98;
            ctx.drawImage(img, dx, dy, drawW, drawH);
            ctx.restore();
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
        }
    }
    else if (obj.type >= 40 && obj.type <= 59) {
        // Use per-type pulse intensity (DECO_PULSE[type]) when available, otherwise fallback to global decoPulse.
        const pulseVal = (typeof DECO_PULSE[obj.type] === 'number') ? DECO_PULSE[obj.type] : decoPulse;

        // List of decoration types that should render exactly at block size (TILE_SIZE x TILE_SIZE)
        const forceBlockSizeTypes = [41, 43, 44, 47, 48, 54];

        // Special case: type 57 is the chain decoration and must always use the Chain.png texture without pulsing or swapping.
        if (obj.type === 57) {
            const img = DECO_IMAGES[obj.type];
            // Render chain as exactly two tiles tall, centered horizontally and aligned to the bottom tile.
            const drawW = Math.round(obj.w * 0.72);
            const drawH = obj.h * 2;
            const dx = obj.x + Math.round((obj.w - drawW) / 2);
            const dy = obj.y + obj.h - drawH;

            ctx.save();
            // Ensure the chain is drawn at full opacity and without any pulse-based tinting.
            ctx.globalAlpha = 1.0;
            ctx.shadowBlur = 0;
            if (img && img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, dx, dy, drawW, drawH);
            } else {
                // Minimal fallback rectangle if asset is missing (this will be rare).
                ctx.fillStyle = '#cccccc';
                ctx.fillRect(dx, dy, drawW, drawH);
                ctx.strokeStyle = '#999999';
                ctx.strokeRect(dx, dy, drawW, drawH);
            }
            ctx.restore();
        } else {
            const img = DECO_IMAGES[obj.type];
            if (forceBlockSizeTypes.includes(obj.type)) {
                // Special-case: type 47 uses a taller visual to make the deco read as a vertical element.
                // Render type 47 narrower than a full tile so it appears less wide but still tall.
                const drawW = (obj.type === 47) ? Math.round(TILE_SIZE * 0.6) : TILE_SIZE;
                // make type 47 noticeably taller (2.2 tiles) so it reads as a tall decoration
                const drawH = (obj.type === 47) ? Math.round(TILE_SIZE * 2.2) : TILE_SIZE;
                // center horizontally; align taller items to the bottom of their tile so they extend upward
                const dx = obj.x + (obj.w - drawW) / 2;
                const dy = (obj.type === 47) ? (obj.y + obj.h - drawH) : (obj.y + (obj.h - drawH) / 2);
                ctx.save();
                // Gentle pulse glow for these small decor items
                const glow = Math.min(20, 4 + pulseVal * 20);
                if (pulseVal > 0.015) {
                    ctx.shadowColor = `rgba(255,255,255,${0.5 * Math.min(1, pulseVal)})`;
                    ctx.shadowBlur = glow;
                } else {
                    ctx.shadowBlur = 0;
                }
                ctx.globalAlpha = 0.95;
                if (img && img.complete && img.naturalWidth > 0) {
                    ctx.drawImage(img, dx, dy, drawW, drawH);
                } else {
                    ctx.fillStyle = `rgba(200,200,200,${0.2 + Math.min(0.7, pulseVal * 0.8)})`;
                    ctx.fillRect(dx, dy, drawW, drawH);
                    ctx.strokeStyle = '#999'; ctx.strokeRect(dx, dy, drawW, drawH);
                }
                ctx.restore();
            } else {
                // Default decorative rendering (scaled/pulsed)
                // Make decorations smaller by default and responsive to pulse
                const scalePulse = Math.min(2.2, 0.9 + pulseVal * 1.6);
                const baseScaleFactor = 0.33;
                const alphaBase = 0.45 + Math.min(0.9, pulseVal * 1.1);
                const glow = Math.min(32, 4 + pulseVal * 40);

                const iw = (img && img.naturalWidth) ? img.naturalWidth : obj.w;
                const ih = (img && img.naturalHeight) ? img.naturalHeight : obj.h;
                const boxW = obj.w, boxH = obj.h;
                const baseScale = Math.min(boxW / iw, boxH / ih) * baseScaleFactor;
                const drawW = iw * baseScale * scalePulse;
                const drawH = ih * baseScale * scalePulse;
                const dx = obj.x + (boxW - drawW) / 2;
                const dy = obj.y + (boxH - drawH) / 2;

                if (img && img.complete && img.naturalWidth > 0) {
                    ctx.save();
                    if (pulseVal > 0.015) {
                        ctx.shadowColor = `rgba(255,255,255,${0.7 * Math.min(1, pulseVal)})`;
                        ctx.shadowBlur = glow;
                    } else {
                        ctx.shadowBlur = 0;
                    }
                    ctx.globalAlpha = alphaBase;
                    ctx.drawImage(img, dx, dy, drawW, drawH);
                    ctx.restore();
                } else {
                    ctx.save();
                    const w = obj.w, h = obj.h;
                    const dw = w * baseScaleFactor * scalePulse, dh = h * baseScaleFactor * scalePulse;
                    const ddx = obj.x + (w - dw) / 2, ddy = obj.y + (h - dh) / 2;
                    ctx.fillStyle = `rgba(200,200,200,${0.18 + Math.min(0.8, pulseVal * 0.9)})`;
                    ctx.fillRect(ddx, ddy, dw, dh);
                    ctx.strokeStyle = '#999'; ctx.strokeRect(ddx, ddy, dw, dh);
                    ctx.fillStyle = '#fff'; ctx.font = "10px Arial"; ctx.textAlign = "center";
                    ctx.fillText("DECOR", obj.x + obj.w/2, obj.y + obj.h/2 + 2);
                    ctx.restore();
                }
            }
        }
    }

    ctx.restore();
}

function drawLevelObjects(camX, lvlData) {
    for (const obj of lvlData) {
        // Compute a viewport-aware render margin so zooming out (larger view width) expands render distance.
        // Use editorZoom when in editor to reflect the camera size; otherwise use 1 for gameplay.
        const effectiveZoom = (gameState === 'editor' && typeof editorZoom === 'number') ? editorZoom : 1;
        const viewportWidth = (canvas.width / renderScale) / effectiveZoom;
        // margin scales with viewport and guarantees a sensible minimum so near-zoom still culls close objects.
        const renderMargin = Math.max(200, Math.round(viewportWidth * 1.2));
        if (obj.x < camX - renderMargin || obj.x > camX + viewportWidth + renderMargin) continue;
        
        // Don't draw deactivated triggers in play mode (like coins and used orbs)
        if (gameState === 'playing' && !obj.active && [3,15,16,17,18,19,6].includes(obj.type)) continue;
        drawSingleObject(ctx, obj);

        if (gameState === 'editor') {
            if (selectedObjects.includes(obj)) {
                ctx.save();
                ctx.strokeStyle = COLORS.selectOutline;
                ctx.lineWidth = 3;
                ctx.strokeRect(obj.x - 2, obj.y - 2, obj.w + 4, obj.h + 4);
                ctx.fillStyle = COLORS.selectOutline;
                ctx.fillRect(obj.x + obj.w - 5, obj.y + obj.h - 5, 10, 10);
                ctx.restore();
            }
        }

        if (showHitboxes) {
            ctx.save();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(0, 255, 0, 0.85)';
            ctx.fillStyle = 'rgba(0,255,0,0.12)';

            // Helper to draw rect
            const drawRect = (r) => { ctx.strokeRect(r.x, r.y, r.w, r.h); ctx.fillRect(r.x, r.y, r.w, r.h); };
            // Helper to draw circle (as bounding box and circle)
            const drawCircle = (cx, cy, r) => {
                ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
                ctx.fillStyle = 'rgba(0,255,0,0.08)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = 'rgba(0,255,0,0.12)';
            };
            // Helper to draw triangle hit area
            const drawTriangle = (pts) => {
                ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
                ctx.lineTo(pts[1].x, pts[1].y); ctx.lineTo(pts[2].x, pts[2].y); ctx.closePath();
                ctx.stroke(); ctx.fill();
            };

            // Draw per-type hitboxes matching physics checks
            if (obj.type === 1 || obj.type === 33 || obj.type === 34 || obj.type === 35 || (obj.type >= 63 && obj.type <= 70)) {
                // full solid tile
                drawRect({ x: obj.x, y: obj.y, w: obj.w, h: obj.h });
            }
            else if (obj.type === 31 || obj.type === 32) {
                const rot = (obj.rotation || 0) % 360;
                let p1, p2, pc;
                if (obj.type === 31) { p1 = {x:0, y:1}; p2 = {x:1, y:0}; pc = {x:1, y:1}; }
                else { p1 = {x:0, y:0}; p2 = {x:1, y:1}; pc = {x:0, y:1}; }
                const rotate = (p) => {
                    if (rot === 90) return {x: 1 - p.y, y: p.x};
                    if (rot === 180) return {x: 1 - p.x, y: 1 - p.y};
                    if (rot === 270) return {x: p.y, y: 1 - p.x};
                    return p;
                };
                const rp1 = rotate(p1), rp2 = rotate(p2), rpc = rotate(pc);
                const pts = [
                    {x: obj.x + rp1.x * obj.w, y: obj.y + rp1.y * obj.h},
                    {x: obj.x + rp2.x * obj.w, y: obj.y + rp2.y * obj.h},
                    {x: obj.x + rpc.x * obj.w, y: obj.y + rpc.y * obj.h}
                ];
                drawTriangle(pts);

                // Draw the "behind the slope" killbox so designers can see where the player's small red hitbox would be killed.
                try {
                    const backHB = getSlopeBackHitbox(obj);
                    if (backHB && backHB.w > 0 && backHB.h > 0) {
                        // red translucent fill and solid red outline for clarity
                        ctx.save();
                        ctx.fillStyle = 'rgba(255,0,0,0.28)';
                        ctx.strokeStyle = 'rgba(255,0,0,0.95)';
                        ctx.lineWidth = 1.5;
                        ctx.fillRect(backHB.x, backHB.y, backHB.w, backHB.h);
                        ctx.strokeRect(backHB.x, backHB.y, backHB.w, backHB.h);
                        ctx.restore();
                    }
                } catch (e) {
                    // ignore drawing errors
                }
            }
            else if (obj.type === 2 || obj.type === 7) {
                // spikes with reduced internal kill region
                if (obj.type === 2) {
                    const hb = { x: obj.x + 14, y: obj.y + 10, w: obj.w - 28, h: obj.h - 20 };
                    drawRect(hb);
                    // visual tip triangle
                    ctx.beginPath();
                    ctx.moveTo(obj.x, obj.y + obj.h);
                    ctx.lineTo(obj.x + obj.w / 2, obj.y);
                    ctx.lineTo(obj.x + obj.w, obj.y + obj.h);
                    ctx.closePath();
                    ctx.stroke();
                } else {
                    // thin top-kill area for small spike variant (type 7)
                    const hb = { x: obj.x + 16, y: obj.y + 25, w: obj.w - 32, h: obj.h - 25 };
                    drawRect(hb);
                }
            }
            else if (obj.type === 28) {
                // tall spike: expanded vertical killbox
                const hb = { x: obj.x + 8, y: obj.y - obj.h * 0.2, w: obj.w - 16, h: obj.h * 1.2 };
                drawRect(hb);
                // draw spike silhouette for clarity
                ctx.beginPath(); ctx.moveTo(obj.x + obj.w * 0.1, obj.y + obj.h); ctx.lineTo(obj.x + obj.w/2, obj.y - obj.h*0.35); ctx.lineTo(obj.x + obj.w*0.9, obj.y + obj.h); ctx.closePath(); ctx.stroke();
            }
            else if (obj.type === 29) {
                // double-row spike: left and right kill halves (narrower)
                const hbL = { x: obj.x + 6, y: obj.y + obj.h*0.25, w: (obj.w*0.5) - 12, h: obj.h*0.75 };
                const hbR = { x: obj.x + obj.w*0.5 + 6, y: obj.y + obj.h*0.25, w: (obj.w*0.5) - 12, h: obj.h*0.75 };
                drawRect(hbL); drawRect(hbR);
            }
            else if (obj.type === 30) {
                // rotating saw: circular kill area
                const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2, r = Math.max(obj.w, obj.h) * 0.45;
                drawCircle(cx, cy, r);
                // bounding box for reference
                ctx.strokeStyle = 'rgba(0,255,0,0.5)'; ctx.strokeRect(obj.x, obj.y, obj.w, obj.h); ctx.strokeStyle = 'rgba(0,255,0,0.85)';
            }
            else if ([3,15,16,17,18,19].includes(obj.type)) {
                // orbs: expanded pickup radius matching trigger check (1.4x)
                const exp = 1.4; const sz = obj.w * exp; const off = (sz - obj.w) / 2;
                const hb = { x: obj.x - off, y: obj.y - off, w: sz, h: sz };
                drawRect(hb);
                // orb circle
                drawCircle(obj.x + obj.w/2, obj.y + obj.h/2, Math.max(12, obj.w * 0.4));
            }
            else if (obj.type === 4 || [8,9,10,11,12,13,38,36,37].includes(obj.type)) {
                // standardized portal hitbox (3x1 blocks)
                const visH = TILE_SIZE * 3;
                const visW = TILE_SIZE;
                const centerX = obj.x + obj.w / 2;
                const centerY = obj.y + obj.h / 2;
                drawRect({ x: centerX - visW/2, y: centerY - visH/2, w: visW, h: visH });
            }
            else if (obj.type === 6) {
                // coin pickup - show circular pickup area
                const cx = obj.x + obj.w/2, cy = obj.y + obj.h/2;
                drawCircle(cx, cy, 15);
            }
            else if (obj.type === 5) {
                // pad - small semicircular activation at bottom
                const hb = { x: obj.x + 5, y: obj.y + 30, w: obj.w - 10, h: 10 };
                drawRect(hb);
                ctx.beginPath(); ctx.arc(obj.x + obj.w/2, obj.y + obj.h, 10, Math.PI, 0); ctx.stroke();
            }
            else if (obj.type === 55) {
                // start position: small marker box
                drawRect({ x: obj.x, y: obj.y, w: obj.w, h: obj.h });
            }
            else if (obj.type >= 20 && obj.type <= 24) {
                // speed portals - simple bounding rect and arrow marker
                drawRect({ x: obj.x, y: obj.y, w: obj.w, h: obj.h });
                ctx.strokeStyle = 'rgba(255,255,255,0.9)';
                ctx.beginPath();
                ctx.moveTo(obj.x + 6, obj.y + 6); ctx.lineTo(obj.x + obj.w - 6, obj.y + obj.h/2); ctx.lineTo(obj.x + 6, obj.y + obj.h - 6);
                ctx.stroke();
                ctx.strokeStyle = 'rgba(0,255,0,0.85)';
            }
            else if (obj.type >= 40 && obj.type <= 54) {
                // decorations: draw their tile rect and a pulse-guideline indicator when present
                const drawW = obj.w || TILE_SIZE; const drawH = obj.h || TILE_SIZE;
                ctx.strokeStyle = 'rgba(255,255,0,0.6)'; ctx.strokeRect(obj.x, obj.y, drawW, drawH);
                ctx.strokeStyle = 'rgba(0,255,0,0.85)';
            } else {
                // default: draw object's bounding rect
                drawRect({ x: obj.x, y: obj.y, w: obj.w, h: obj.h });
            }

            ctx.restore();
        }
    }
    
    // Draw Box Selection Overlay
    if (isBoxSelecting) {
        ctx.save();
        ctx.fillStyle = COLORS.boxSelect;
        ctx.strokeStyle = COLORS.boxSelectBorder;
        ctx.lineWidth = 2;
        const w = boxEnd.x - boxStart.x;
        const h = boxEnd.y - boxStart.y;
        ctx.fillRect(boxStart.x, boxStart.y, w, h);
        ctx.strokeRect(boxStart.x, boxStart.y, w, h);
        ctx.restore();
    }
}

// Added back the missing drawEditor function
/**
 * Remade Editor Timeline: Sleeker and functional as a seek bar.
 */
function drawEditorTimeline(ctx, vWidth, vHeight, camX, musicLineX, levelData) {
    const barH = 26;
    const barY = vHeight - barH;
    const worldWidth = getLevelWidth();
    
    ctx.save();
    // Background
    ctx.fillStyle = "rgba(10,10,10,0.9)";
    ctx.fillRect(0, barY, vWidth, barH);
    ctx.strokeStyle = "#00FFFF";
    ctx.lineWidth = 1;
    // use helper for rounded border to keep consistent visuals
    roundRect(ctx, 0, barY, vWidth, barH, 4, false, true);

    // Markers for speed portals
    const drawMarkers = (arr) => {
        if(!arr) return;
        for(const o of arr) {
            if(o && o.type >= 20 && o.type <= 24) {
                const tx = (o.x / worldWidth) * vWidth;
                let col = "#fff";
                if(o.type===20) col = COLORS.speedSlow;
                if(o.type===21) col = COLORS.speedNormal;
                if(o.type===22) col = COLORS.speedFast;
                if(o.type===23) col = COLORS.speedFaster;
                if(o.type===24) col = COLORS.speedFastest;
                ctx.fillStyle = col;
                ctx.fillRect(tx - 1, barY + 4, 2, barH - 8);
            }
        }
    };
    drawMarkers(levelData);

    // Camera indicator (translucent block)
    const viewW_world = (vWidth) / (editorZoom || 1);
    const camTX = (camX / worldWidth) * vWidth;
    const camTW = (viewW_world / worldWidth) * vWidth;
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(camTX, barY, camTW, barH);
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.strokeRect(camTX, barY, camTW, barH);

    // Playhead (Yellow line)
    if (isMusicLineActive) {
        const playTX = (musicLineX / worldWidth) * vWidth;
        ctx.fillStyle = "#FFD700";
        ctx.shadowBlur = 8;
        ctx.shadowColor = "#FFD700";
        ctx.fillRect(playTX - 1, barY - 2, 3, barH + 4);
        
        // head handle
        ctx.beginPath();
        ctx.moveTo(playTX, barY - 4);
        ctx.lineTo(playTX - 6, barY - 12);
        ctx.lineTo(playTX + 6, barY - 12);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

function drawEditor() {
    // Editor preview: temporarily apply color-trigger appearance when the editor camera passes a color trigger
    // Save original colors so we can restore them after drawing the editor UI
    const _origBG = gameBackgroundColor;
    const _origFloor = gameFloorColor;

    // compute editor viewport in world space
    const vWidth_world = (canvas.width / renderScale) / (editorZoom || 1);
    const viewLeft = editorCamera.x;
    const viewRight = editorCamera.x + vWidth_world;

    // If any color trigger's center X lies within the editor camera view, apply its color as a live preview.
    // We respect the trigger's targetType ('GROUND' -> floor, otherwise BG).
    for (const o of customLevel) {
        if (!o || o.type !== 14) continue;
        const lineX = (o.x || 0) + (o.w || TILE_SIZE) / 2;
        if (lineX >= viewLeft && lineX <= viewRight) {
            if (o.targetType === 'GROUND') gameFloorColor = o.triggerColor || gameFloorColor;
            else gameBackgroundColor = o.triggerColor || gameBackgroundColor;
            // do not break: later triggers in view can override earlier ones (matches visual stacking)
        }
    }

    ctx.save();
    ctx.scale(renderScale, renderScale);
    
    ctx.save();
    ctx.scale(editorZoom, editorZoom);

    drawBackground(editorCamera.x, editorCamera.y, true, editorZoom); 
    // Editor event overlay preview (shows how triggers/event will look)
    try { drawEventOverlays(); } catch (e) {}
    
    ctx.translate(-editorCamera.x, -editorCamera.y); 
    
    drawLevelObjects(editorCamera.x, customLevel); 

    const worldMx = (mouseX / editorZoom) + editorCamera.x;
    const worldMy = (mouseY / editorZoom) + editorCamera.y;
    
    if (editorTool !== 99 && editorTool !== 0) {
        const snapX = Math.floor(worldMx / TILE_SIZE) * TILE_SIZE;
        const snapY = Math.floor(worldMy / TILE_SIZE) * TILE_SIZE;
        
        ctx.globalAlpha = 0.5; 
        const previewObj = {
            x: snapX, 
            y: snapY, 
            w: TILE_SIZE, 
            h: TILE_SIZE, 
            type: editorTool, 
            rotation: currentPlacementRotation
        };
        // Preview color trigger color default
        if(editorTool === 14) previewObj.triggerColor = "#FF0000";

        drawSingleObject(ctx, previewObj);
        ctx.globalAlpha = 1.0;
    }
    
    // Draw the music progress line when active
    if (isMusicLineActive) {
        try {
            ctx.save();
            ctx.strokeStyle = `rgba(255, 255, 255, 0.95)`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(musicLineX, -99999);
            ctx.lineTo(musicLineX, 99999);
            ctx.stroke();
            ctx.fillStyle = '#FFEA00';
            ctx.beginPath(); ctx.arc(musicLineX, editorCamera.y + (canvas.height / renderScale) * 0.5, 8, 0, Math.PI*2); ctx.fill();
            ctx.restore();

            if (musicAudio && musicAudio.ended) {
                isMusicLineActive = false;
                try { musicAudio.pause(); musicAudio.currentTime = 0; } catch (e) {}
            }
        } catch (e) {}
    }

    if (showEditorTrail && editorTrail.length > 0) {
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(editorTrail[0].x, editorTrail[0].y);
        for (let i = 1; i < editorTrail.length; i++) {
            ctx.lineTo(editorTrail[i].x, editorTrail[i].y);
        }
        ctx.stroke();
    }

    ctx.restore();
    ctx.restore();

    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    
    ctx.save();
    ctx.scale(renderScale, renderScale);

    ctx.fillStyle = "rgba(0,0,0,0.8)";
    ctx.fillRect(0, 0, vWidth, 50);
    
    // Left side
    const drawBtn = (x, y, w, h, col, label, textCol = "white", fSize = 14) => {
        ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = textCol; ctx.font = `bold ${fSize}px Segoe UI`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(label, x + w/2, y + h/2 + 1);
    };

    drawBtn(10, 5, 80, 40, "#444", "MENU", "white", 16);
    drawBtn(100, 5, 60, 40, "#333", "UNDO", "white", 12);
    drawBtn(165, 5, 60, 40, "#333", "REDO", "white", 12);
    
    ctx.fillStyle = "white"; ctx.font = "20px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("EDITOR MODE", vWidth/2, 25);

    // Right side: MAIN PUBLISH button added (owner-only)
    // MAIN PUBLISH button: only render for the owner (game creator or agreed owner candidate)
    try {
        const isOwnerViewer = (currentUser && (currentUser.username === GAME_CREATOR || (currentUser.username === OWNER_CANDIDATE && ownerAgreed)));
        if (isOwnerViewer) {
            drawBtn(vWidth - 615, 5, 100, 40, "#8A2BE2", "MAIN PUBLISH");
        }
    } catch (e) {
        // on error, do not show the owner-only control
    }
    drawBtn(vWidth - 335, 5, 110, 40, "#B22222", "CLEAR");
    drawBtn(vWidth - 165, 5, 75, 40, "#00BFFF", "PUBLISH");
    drawBtn(vWidth - 240, 5, 70, 40, "#DAA520", "IMPORT");
    drawBtn(vWidth - 315, 5, 70, 40, "#9370DB", "EXPORT");
    drawBtn(vWidth - 390, 5, 70, 40, "#4682B4", "LOAD");
    drawBtn(vWidth - 465, 5, 70, 40, "#2E8B57", "SAVE");
    drawBtn(vWidth - 540, 5, 70, 40, isMusicModalOpen ? "#00FFFF" : "#333", "SONG", isMusicModalOpen ? "black" : "white");
    
    if (editorMessageTimer > 0) {
        ctx.fillStyle = `rgba(0, 255, 0, ${Math.min(1, editorMessageTimer/30)})`;
        ctx.font = "bold 30px Segoe UI";
        ctx.fillText(editorMessage, vWidth/2, 100);
    }




    
    // Draw Category Tabs
    // Use shared tab geometry so rendering and input hit-areas are identical
    const tabsGeom = getEditorTabsGeometry(vWidth, vHeight, 80, 24, 5);
    const tabWidth = tabsGeom.tabWidth;
    const tabHeight = tabsGeom.tabHeight;
    const tabStartX = tabsGeom.tabStartX;
    const tabStartY = tabsGeom.tabStartY;
    const spacing = tabsGeom.spacing;

    for (let i = 0; i < EDITOR_TABS.length; i++) {
        const tab = EDITOR_TABS[i];
        const tx = tabStartX + i * (tabWidth + spacing);
        const isActive = currentEditorTab === tab.id;

        ctx.fillStyle = isActive ? "#00FFFF" : "#444";
        roundRect(ctx, tx, tabStartY, tabWidth, tabHeight, 6, true, true);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1;
        roundRect(ctx, tx, tabStartY, tabWidth, tabHeight, 6, false, true);

        ctx.fillStyle = isActive ? "#000" : "#fff";
        ctx.font = "bold 12px Segoe UI";
        ctx.textAlign = "center";
        // vertically center the tab label using the tabHeight midpoint
        ctx.fillText(tab.label, tx + tabWidth / 2, tabStartY + (tabHeight / 2));
    }

    // Filter tools based on current tab
    const toolW = 50, toolH = 50;
    const filteredTools = EDITOR_TOOLS.filter(t => t.category === currentEditorTab);

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filteredTools.length / TOOLS_PER_PAGE));
    if (editorToolbarPage >= totalPages) editorToolbarPage = totalPages - 1;
    const pageStart = editorToolbarPage * TOOLS_PER_PAGE;
    const pageTools = filteredTools.slice(pageStart, pageStart + TOOLS_PER_PAGE);

    // Make toolbar full-width and align tool icons centered within it
    const toolbarW = vWidth;
    const startX = 0;
    const startY = vHeight - 70;
    // compute tools layout width and centered start so icons are centered in the toolbar
    const toolsTotalW = pageTools.length * (toolW + 10);
    const toolsStartX = Math.max(startX + 8, (vWidth - toolsTotalW) / 2);

    // background for toolbar (stretched to bottom)
    ctx.fillStyle = "rgba(0,0,0,0.8)";
    const toolbarBgX = startX - 40;
    const toolbarBgY = startY - 10;
    const toolbarBgW = toolbarW + 80;
    // stretch the background from its top down to the bottom of the viewport so toolbox remains anchored
    const toolbarBgH = vHeight - toolbarBgY;
    ctx.fillRect(toolbarBgX, toolbarBgY, toolbarBgW, toolbarBgH);

    // draw left/right nav if needed
    const navSize = 36;
    // place arrows flush inside the toolbar edges with a small 8px inner margin so they don't hang off-screen
    const navLeftX = startX + 8;
    const navRightX = startX + toolbarW - navSize - 8;
    const navY = startY + 7;

    if (totalPages > 1) {
        // left
        ctx.fillStyle = editorToolbarPage > 0 ? "#00FFFF" : "#333";
        ctx.fillRect(navLeftX, navY, navSize, navSize);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(navLeftX, navY, navSize, navSize);
        ctx.fillStyle = editorToolbarPage > 0 ? "#000" : "#888";
        ctx.font = "bold 20px Segoe UI"; ctx.textAlign = "center"; ctx.fillText("<", navLeftX + navSize/2, navY + navSize/2 + 6);

        // right
        ctx.fillStyle = editorToolbarPage < totalPages - 1 ? "#00FFFF" : "#333";
        ctx.fillRect(navRightX, navY, navSize, navSize);
        ctx.strokeStyle = "#fff"; ctx.strokeRect(navRightX, navY, navSize, navSize);
        ctx.fillStyle = editorToolbarPage < totalPages - 1 ? "#000" : "#888";
        ctx.fillText(">", navRightX + navSize/2, navY + navSize/2 + 6);

        // page indicator (moved to bottom of toolbar)
        ctx.fillStyle = "#fff"; ctx.font = "12px Segoe UI"; ctx.textAlign = "center";
        // place the page counter beneath the toolbar icons for better alignment with the toolbox
        ctx.fillText(`${editorToolbarPage + 1} / ${totalPages}`, startX + toolbarW/2, startY + toolH + 12);
    }

    for (let i = 0; i < pageTools.length; i++) {
        const tool = pageTools[i];
        // Use the same centered toolsStartX as the input hit-testing code so drawn icons and click areas align exactly.
        const tx = toolsStartX + i * (toolW + 10);
        const ty = startY;
        
        ctx.fillStyle = tool.color; 
        if (tool.id === 99 || tool.id === 0) {
             ctx.fillRect(tx, ty, toolW, toolH);
        } else {
             ctx.fillStyle = "#222";
             ctx.fillRect(tx, ty, toolW, toolH);

             // compute an icon size that always fits inside the tool cell with padding
             const iconPadding = 8;
             const maxIconW = Math.max(8, toolW - iconPadding * 2);
             const maxIconH = Math.max(8, toolH - iconPadding * 2);
             const iconSize = Math.min(maxIconW, maxIconH, TILE_SIZE);

             // center the preview icon inside the tool cell
             const iconX = tx + Math.round((toolW - iconSize) / 2);
             const iconY = ty + Math.round((toolH - iconSize) / 2);

             const iconObj = {
                 x: iconX,
                 y: iconY,
                 w: iconSize,
                 h: iconSize,
                 type: tool.id,
                 rotation: 0
             };
             if (tool.id === 14) iconObj.triggerColor = "#FFA500";
             drawSingleObject(ctx, iconObj);
        }

        if (editorTool === tool.id) {
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.strokeRect(tx-2, ty-2, toolW+4, toolH+4);
        } else {
            ctx.strokeStyle = "#888"; ctx.lineWidth = 1; ctx.strokeRect(tx, ty, toolW, toolH);
        }
        
        if (tool.id === 99 || tool.id === 0) {
            ctx.fillStyle = "white"; ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center";
            // vertically center the tool label within the tool cell
            ctx.fillText(tool.label, tx + toolW/2, ty + toolH/2);
        }

        // Hover Tooltip: Show ID for the object
        if (mouseX >= tx && mouseX <= tx + toolW && mouseY >= ty && mouseY <= ty + toolH) {
            ctx.save();
            ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
            ctx.fillRect(tx, ty - 22, toolW, 18);
            ctx.strokeStyle = "#00FFFF";
            ctx.lineWidth = 1;
            ctx.strokeRect(tx, ty - 22, toolW, 18);
            ctx.fillStyle = "white";
            ctx.font = "bold 10px Segoe UI";
            ctx.textAlign = "center";
            ctx.fillText(`ID: ${tool.id}`, tx + toolW/2, ty - 9);
            ctx.restore();
        }
    }

    if (selectedObjects.length > 0) {
        const panelX = vWidth - 200;
        const panelY = 80;
        
        // increase panel height so there is room for the new "Set Group" button
        ctx.fillStyle = "rgba(0,0,0,0.8)";
        ctx.fillRect(panelX, panelY, 180, 220);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
        ctx.strokeRect(panelX, panelY, 180, 220);
        
        ctx.fillStyle = "white"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
        const title = selectedObjects.length > 1 ? `EDIT (${selectedObjects.length})` : "EDIT OBJECT";
        ctx.fillText(title, panelX + 90, panelY + 20);
        
        // Special UI for Color Trigger
        if (selectedObjects.length === 1 && selectedObjects[0].type === 14) {
             const o = selectedObjects[0];
             const rgb = hexToRgb(o.triggerColor || '#FF0000');
             
             // Target Toggle
             ctx.fillStyle = o.targetType === 'BG' ? '#00FFFF' : '#555';
             ctx.fillRect(panelX + 10, panelY + 40, 80, 30);
             ctx.fillStyle = '#fff'; ctx.fillText(o.targetType || 'BG', panelX + 50, panelY + 60);

             // Sliders R, G, B
             const drawSlider = (label, val, y, c) => {
                 ctx.fillStyle = c; ctx.fillText(label, panelX + 20, y + 15);
                 // Bar
                 ctx.fillStyle = '#555'; ctx.fillRect(panelX + 50, y, 120, 20);
                 // Handle
                 const handleX = (val / 255) * 120;
                 ctx.fillStyle = '#fff'; ctx.fillRect(panelX + 50 + handleX - 5, y - 5, 10, 30);
             };
             
             drawSlider('R', rgb.r, panelY + 90, '#FF0000');
             drawSlider('G', rgb.g, panelY + 130, '#00FF00');
             drawSlider('B', rgb.b, panelY + 170, '#0000FF');

             // Fade speed slider (0.0 - 0.20)
             ctx.fillStyle = '#fff'; ctx.font = "12px Segoe UI"; ctx.textAlign = "left";
             ctx.fillText('Fade', panelX + 20, panelY + 205);
             // Bar
             ctx.fillStyle = '#555'; ctx.fillRect(panelX + 50, panelY + 190, 120, 20);
             // Handle
             const handleX = ( (o.fadeSpeed || 0.02) / 0.2 ) * 120;
             ctx.fillStyle = '#fff'; ctx.fillRect(panelX + 50 + handleX - 5, panelY + 185, 10, 30);
             ctx.textAlign = "center";
             ctx.fillStyle = "#fff"; ctx.fillText(((o.fadeSpeed||0.02)*100).toFixed(0) + '%', panelX + 110, panelY + 205);
             
             // Preview Box
             ctx.fillStyle = o.triggerColor;
             ctx.fillRect(panelX + 100, panelY + 40, 50, 30);
             ctx.strokeStyle = '#fff'; ctx.strokeRect(panelX + 100, panelY + 40, 50, 30);
             
             // Delete Button moved down
             ctx.fillStyle = "#ff4444"; 
             ctx.fillRect(panelX + 10, panelY + 260, 160, 30);
             ctx.fillStyle = "white"; ctx.fillText("DELETE", panelX + 90, panelY + 280);
             
             // Expand panel height for color UI
             ctx.strokeStyle = "#fff"; ctx.strokeRect(panelX, panelY, 180, 300);

        } else {
            // Standard Gizmo
            ctx.fillStyle = "#8A2BE2"; 
            ctx.fillRect(panelX + 10, panelY + 40, 80, 30);
            ctx.strokeRect(panelX + 10, panelY + 40, 80, 30);
            
            let rotText = "Rot";
            if (selectedObjects.length === 1) rotText = "Rot: " + (selectedObjects[0].rotation||0) + "°";
            ctx.fillStyle = "white"; ctx.fillText(rotText, panelX + 50, panelY + 60);

            ctx.fillStyle = "#2E8B57"; 
            ctx.fillRect(panelX + 100, panelY + 40, 30, 30);
            ctx.strokeRect(panelX + 100, panelY + 40, 30, 30);
            ctx.fillStyle = "white"; ctx.fillText("+", panelX + 115, panelY + 60);
            
            ctx.fillStyle = "#B22222"; 
            ctx.fillRect(panelX + 140, panelY + 40, 30, 30);
            ctx.strokeRect(panelX + 140, panelY + 40, 30, 30);
            ctx.fillStyle = "white"; ctx.fillText("-", panelX + 155, panelY + 60);

            // NEW: Set Group button (matches input handling coordinates)
            ctx.fillStyle = "#FF69B4";
            ctx.fillRect(panelX + 10, panelY + 100, 160, 30);
            ctx.strokeStyle = "#fff";
            ctx.strokeRect(panelX + 10, panelY + 100, 160, 30);
            ctx.fillStyle = "#000";
            ctx.font = "bold 14px Segoe UI";
            ctx.textAlign = "center";
            ctx.fillText("SET GROUP", panelX + 90, panelY + 120);
            ctx.textAlign = "start";

            // Delete button moved below Set Group
            ctx.fillStyle = "#ff4444"; 
            ctx.fillRect(panelX + 10, panelY + 140, 160, 30);
            ctx.strokeRect(panelX + 10, panelY + 140, 160, 30);
            ctx.fillStyle = "white"; ctx.fillText("DELETE", panelX + 90, panelY + 160);
            
            ctx.fillStyle = "#aaa"; ctx.font = "12px monospace";
            if (selectedObjects.length === 1) {
                ctx.fillText(`X:${selectedObjects[0].x} Y:${selectedObjects[0].y}`, panelX + 90, panelY + 190);
            } else {
                ctx.fillText("Multiple Selected", panelX + 90, panelY + 190);
            }
        }
    }

    // Draw MUSIC, Play and Trail controls in top-right area near settings
    // MUSIC toggle button (leftmost of this group)
    const musicActive = isMusicLineActive || (musicAudio && !musicAudio.paused);
    ctx.fillStyle = musicActive ? "#FFD700" : "#333";
    ctx.fillRect(vWidth - 335, 60, 110, 40);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(vWidth - 335, 60, 110, 40);
    ctx.fillStyle = musicActive ? "#000" : "#fff"; ctx.font = "bold 13px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(musicActive ? "STOP MUSIC?" : "MUSIC", vWidth - 280, 82);

    // Trail toggle (middle)
    ctx.fillStyle = showEditorTrail ? "#32CD32" : "#B22222";
    ctx.fillRect(vWidth - 220, 60, 80, 40);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(vWidth - 220, 60, 80, 40);
    ctx.fillStyle = "white"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText(showEditorTrail ? "TRAIL ON" : "TRAIL OFF", vWidth - 180, 82);

    // Play button (right)
    ctx.fillStyle = "#00FF00"; ctx.fillRect(vWidth - 120, 60, 80, 40);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(vWidth - 120, 60, 80, 40);
    ctx.fillStyle = "black"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("PLAY", vWidth - 80, 82);

    // Ensure mouse click selection for music modal is handled: if modal open, draw clickable highlights
    if (isMusicModalOpen) {
        // highlight selected track
        const mw = 380, mh = 220, mx = (vWidth - mw) / 2, my = (vHeight - mh) / 2;
        ctx.strokeStyle = "#FFD700"; ctx.lineWidth = 2;
        const idx = selectedMusicIndex;
        if (idx >= 0 && idx < MUSIC_LIST.length) {
            const y = my + 70 + idx * 40;
            ctx.strokeRect(mx + 20, y - 20, mw - 40, 34);
        }
    }

    ctx.textAlign = "start";
    ctx.restore(); 

    // restore original colors after drawing editor so changes only preview in editor view
    gameBackgroundColor = _origBG;
    gameFloorColor = _origFloor;
}

function die() {
    // If already handling death, ignore.
    if (gameState === 'dead' || gameState === 'dying') return;
    if (MODS.noclip) return;

    // If Practice Mode is active and at least one checkpoint exists, respawn at the last checkpoint instead of entering death flow.
    if (practiceModeEnabled && Array.isArray(practiceCheckpoints) && practiceCheckpoints.length > 0) {
        const cp = practiceCheckpoints[practiceCheckpoints.length - 1];
        if (cp) {
            // minor visual + sound feedback
            try {
                if (typeof DEATH_SOUND !== 'undefined') {
                    try { DEATH_SOUND.pause(); } catch (e) {}
                    try { DEATH_SOUND.currentTime = 0; } catch (e) {}
                    // play quieter cue so players know they "failed" but returned to checkpoint
                    DEATH_SOUND.volume = Math.min(0.6, DEATH_SOUND.volume);
                    DEATH_SOUND.play().catch(()=>{});
                }
            } catch (e) {}
            // small particle flourish at checkpoint
            createOrbParticles(cp.x + player.w/2, cp.y + player.h/2, '#FFD700');
            // teleport player to checkpoint and clear transient motion
            player.x = cp.x;
            player.y = cp.y;
            player.vx = getSpeed();
            player.vy = 0;
            player.onGround = false;
            // preserve playing state; do not increment attempts or open death menu
            editorMessage = "Respawned at checkpoint";
            editorMessageTimer = 80;
            return;
        }
    }

    // Play death sound immediately (and only here). Use try/catch to avoid audio errors.
    try {
        if (typeof DEATH_SOUND !== 'undefined') {
            try { DEATH_SOUND.pause(); } catch (e) {}
            try { DEATH_SOUND.currentTime = 0; } catch (e) {}
            DEATH_SOUND.play().catch(()=>{});
        }
    } catch (e) {
        // silent failure if audio unavailable
    }

    gameState = 'dying';
    deathTimer = 30; // 0.5 seconds at 60fps
    if (MODS.screenShake !== false) screenShake = 22; // Stronger shake (only if enabled)
    
    // If this was an endless run, compute seconds survived and record to DB asynchronously
    try {
        if (endlessModeActive) {
            const survivedMs = Math.max(0, Date.now() - (endlessStartTime || Date.now()));
            const seconds = Math.floor(survivedMs / 1000);
            // create record without awaiting to avoid blocking death flow
            (async () => {
                try {
                    if (currentUser && typeof room !== 'undefined' && room && typeof room.collection === 'function') {
                        await room.collection('gd_endless_scores').create({
                            seconds: seconds,
                            username: currentUser.username || 'anonymous',
                            created_at: new Date().toISOString()
                        });
                    }
                } catch (e) {
                    // ignore DB errors
                }
            })();
            // reset endless flag so subsequent normal runs behave normally
            endlessModeActive = false;
            endlessStartTime = 0;
        }
    } catch (e) {
        // ignore any endless bookkeeping errors
    }

    // Improved death effect: More particles + white flash logic
    createDeathParticles(player.x + player.w/2, player.y + player.h/2);
    for(let i=0; i<45; i++) { // More particles
        particles.push({
            x: player.x + player.w/2, 
            y: player.y + player.h/2, 
            vx: (Math.random()-0.5)*25, 
            vy: (Math.random()-0.5)*25, 
            life: 1.5, 
            decay: 0.015 + Math.random() * 0.02, 
            color: i % 2 === 0 ? playerColor : '#FFFFFF',
            size: 3 + Math.random() * 8
        });
    }

    // Create a "death flash" particle
    particles.push({
        x: player.x + player.w/2,
        y: player.y + player.h/2,
        vx: 0, vy: 0, life: 1.0, decay: 0.04,
        color: 'white', size: 120, flash: true
    });

    // stop music on death
    stopEditorMusic();

    // Sync level progress to database
    if (selectedLevelIndex === -2 && selectedOnlineLevel) {
        syncLevelProgressToDatabase(selectedOnlineLevel.id);
    }

    // Handle selected death effect visuals: if explosion chosen, show explode.gif at screen position of death
    try {
        if (selectedDeathEffect === 'explosion') {
            // calculate screen coordinates for player's center
            const screenX = (player.x + player.w/2) - camera.x;
            const screenY = (player.y + player.h/2) - camera.y;
            // create DOM img so the GIF animates natively
            const img = document.createElement('img');
            img.src = '/explode.gif';
            img.style.position = 'absolute';
            img.style.pointerEvents = 'none';
            img.style.left = Math.round((screenX * renderScale) + (canvas.getBoundingClientRect().left || 0) - 64) + 'px';
            img.style.top = Math.round((screenY * renderScale) + (canvas.getBoundingClientRect().top || 0) - 64) + 'px';
            img.style.width = '128px';
            img.style.height = '128px';
            img.style.zIndex = 9999;
            document.body.appendChild(img);
            // remove after short duration
            setTimeout(() => { try { img.remove(); } catch (e) {} }, 800);
        } else {
            // classic: small white flash particles already created above; nothing extra needed
        }
    } catch (e) {
        // ignore any DOM errors
    }
}
function levelComplete() {
    // If we're already finishing, ignore repeated triggers
    if (gameState === 'ending' || gameState === 'won') return;

    // play level-complete sound immediately when the end is reached
    try {
        if (typeof LEVEL_COMPLETE_SOUND !== 'undefined') {
            try { LEVEL_COMPLETE_SOUND.pause(); } catch (e) {}
            try { LEVEL_COMPLETE_SOUND.currentTime = 0; } catch (e) {}
            LEVEL_COMPLETE_SOUND.play().catch(()=>{});
        }
    } catch (e) {}

    // If noclip is active, do not grant rewards or mark bests — inform the player and still play the end effect.
    // If noclip active or this run has been marked by noclipPenalty or noclipRunDisqualified, disallow rewards/progress.
    if (MODS.noclip || noclipPenalty || noclipRunDisqualified) {
        editorMessage = "Finish this level in normal mode to earn rewards.";
        editorMessageTimer = 120;
    } else {
        // Rewards Logic
        // Built-in main levels (by index)
        if (!isPlayTesting && selectedLevelIndex >= 0) {
            const alreadyBeaten = localStorage.getItem('gd_beaten_' + selectedLevelIndex);
            if (!alreadyBeaten) {
                const starReward = selectedLevelIndex + 1;
                const orbReward = (selectedLevelIndex + 1) * 100;
                playerStats.stars += starReward;
                playerStats.orbs += orbReward;
                saveStats();
                localStorage.setItem('gd_beaten_' + selectedLevelIndex, 'true');
            }
        }
        // Online levels: if the level has been rated (has a rating record), award those stars/orbs once
        else if (!isPlayTesting && selectedLevelIndex === -2 && selectedOnlineLevel) {
            try {
                const levelId = selectedOnlineLevel.id;
                if (levelId) {
                    const alreadyBeatenOnline = localStorage.getItem('gd_beaten_online_' + levelId);
                    if (!alreadyBeatenOnline) {
                        const rating = levelRatings.find(r => r.level_id === levelId);
                        if (rating && typeof rating.stars === 'number' && typeof rating.orbs === 'number') {
                            // Award recorded stars and orbs from the rating
                            playerStats.stars += Math.max(0, Number(rating.stars) || 0);
                            playerStats.orbs  += Math.max(0, Number(rating.orbs)  || 0);
                            saveStats();
                            localStorage.setItem('gd_beaten_online_' + levelId, 'true');
                            // Sync completed run to DB
                            syncLevelProgressToDatabase(levelId);
                            editorMessage = `Awarded ${rating.stars}⭐ for beating featured level!`;
                            editorMessageTimer = 120;
                        }
                    }
                }
            } catch (e) {
                console.warn("Failed to award rated online level reward:", e);
            }

            // --- New: update pack progress for any rank packs that include this level ---
            try {
                (async () => {
                    const levelId = selectedOnlineLevel && selectedOnlineLevel.id;
                    if (!levelId || !currentUser) return;

                    const packsContaining = (gdRankPacks || []).filter(p => Array.isArray(p.level_ids) && p.level_ids.includes(levelId));
                    for (const pack of packsContaining) {
                        try {
                            // lookup existing per-user progress record
                            const recs = room.collection('gd_rank_pack_progress').filter({ pack_id: pack.id, username: currentUser.username }).getList() || [];
                            let rec = recs.length > 0 ? recs[0] : null;

                            if (!rec) {
                                // create new progress record with this level marked completed
                                await room.collection('gd_rank_pack_progress').create({
                                    pack_id: pack.id,
                                    username: currentUser.username,
                                    completed_level_ids: [levelId],
                                    completed_count: 1,
                                    unlocked: ( (1 >= (pack.required_demons_to_unlock_next || 0)) ? true : false ),
                                    created_at: new Date().toISOString()
                                });
                                if ((pack.required_demons_to_unlock_next || 0) <= 1) {
                                    editorMessage = `Pack "${pack.name}" unlocked!`;
                                    editorMessageTimer = 120;
                                } else {
                                    editorMessage = `Progressed in pack "${pack.name}" (1/${pack.required_demons_to_unlock_next})`;
                                    editorMessageTimer = 90;
                                }
                            } else {
                                // update: ensure we don't double-count this level
                                const doneIds = Array.isArray(rec.completed_level_ids) ? rec.completed_level_ids.slice() : [];
                                if (!doneIds.includes(levelId)) {
                                    doneIds.push(levelId);
                                    const newCount = (rec.completed_count || 0) + 1;
                                    const willUnlock = newCount >= (pack.required_demons_to_unlock_next || 0);
                                    await room.collection('gd_rank_pack_progress').update(rec.id, {
                                        completed_level_ids: doneIds,
                                        completed_count: newCount,
                                        unlocked: willUnlock
                                    });
                                    if (willUnlock) {
                                        editorMessage = `Pack "${pack.name}" unlocked!`;
                                        editorMessageTimer = 120;
                                    } else {
                                        editorMessage = `Progressed in pack "${pack.name}" (${newCount}/${pack.required_demons_to_unlock_next})`;
                                        editorMessageTimer = 90;
                                    }
                                } // else already counted
                            }
                        } catch (err) {
                            console.warn("Failed to update pack progress for pack", pack && pack.id, err);
                        }
                    }
                })();
            } catch (e) {
                console.warn("Pack progress update failed", e);
            }
        }
    }

    // Start the ending animation instead of instantly showing the end menu.
    // Record the effect origin at the player's center.
    endEffect.active = true;
    endEffect.durationFrames = 60; // ~1 second at 60fps
    endEffect.timer = endEffect.durationFrames;
    endEffect.originX = player.x + player.w / 2;
    endEffect.originY = player.y + player.h / 2;
    // Hide the player for the remainder of the run until restart
    playerHiddenOnWin = true;

    // spawn an initial flourish of particles for visual flair
    for (let i = 0; i < 60; i++) {
        particles.push({
            x: endEffect.originX + (Math.random() - 0.5) * 40,
            y: endEffect.originY + (Math.random() - 0.5) * 40,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            life: 1.0,
            decay: 0.02 + Math.random() * 0.04,
            color: Math.random() > 0.5 ? '#FFD700' : 'rgba(255,255,255,0.8)',
            size: 2 + Math.random() * 4
        });
    }

    // Enter intermediate state (playing->ending). The actual 'won' state will be set when the effect completes.
    gameState = 'ending';
}

/* Draw the end-effect overlay (expanding pulse + vignette) and a cinematic beam that hides the player */
function drawEndEffect() {
    if (!endEffect.active) return;
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;

    // compute normalized progress 0..1 (0 start, 1 end)
    const progress = 1 - (endEffect.timer / Math.max(1, endEffect.durationFrames));
    // expanding radius with ease-out
    const radius = 30 + progress * Math.max(vWidth, vHeight) * 0.7;

    ctx.save();
    ctx.scale(renderScale, renderScale);

    // vignette fade
    ctx.fillStyle = `rgba(0,0,0,${0.25 * progress})`;
    ctx.fillRect(0, 0, vWidth, vHeight);

    // radial pulse centered on effect origin
    const gx = endEffect.originX - camera.x;
    const gy = endEffect.originY - camera.y;
    const grd = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
    grd.addColorStop(0, `rgba(255,255,255,${0.35 * (1 - progress)})`);
    grd.addColorStop(0.6, `rgba(255,255,255,${0.06 * (1 - progress)})`);
    grd.addColorStop(1, `rgba(255,255,255,0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(gx, gy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // subtle expanding ring
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - progress)})`;
    ctx.lineWidth = 4 * (1 - progress) + 1;
    ctx.beginPath();
    ctx.arc(gx, gy, radius * 0.75, 0, Math.PI * 2);
    ctx.stroke();

    // Beam logic: create a vertical bright beam from top of screen to the effect origin during the early/mid phase
    // beam appears between ~10% and ~70% progress for a dramatic "shot" that hides the player.
    const beamStart = 0.10;
    const beamEnd = 0.70;
    if (progress >= beamStart && progress <= beamEnd) {
        const t = (progress - beamStart) / (beamEnd - beamStart); // 0..1 across beam lifetime
        const beamAlpha = 0.95 * (1 - Math.abs(0.5 - t) * 2); // strong center, fade near ends
        const beamWidth = 40 + (1 - Math.abs(0.5 - t) * 2) * 180; // wider in middle

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // beam gradient
        const by = gy;
        const beamX = gx;
        const g = ctx.createLinearGradient(beamX, 0, beamX, by + 50);
        g.addColorStop(0, `rgba(255,255,255,${beamAlpha})`);
        g.addColorStop(0.5, `rgba(255,200,180,${beamAlpha * 0.8})`);
        g.addColorStop(1, `rgba(255,255,255,0.0)`);
        ctx.fillStyle = g;

        // draw wide rectangle centered on player origin
        ctx.beginPath();
        ctx.rect(beamX - beamWidth / 2, -1000 + camera.y, beamWidth, by + 1050); // large rect to ensure full coverage
        ctx.fill();

        // add inner core glow
        const coreGrad = ctx.createLinearGradient(beamX, 0, beamX, by + 50);
        coreGrad.addColorStop(0, `rgba(255,255,255,${beamAlpha})`);
        coreGrad.addColorStop(1, `rgba(255,255,255,0.0)`);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.rect(beamX - (beamWidth * 0.18), -1000 + camera.y, beamWidth * 0.36, by + 1050);
        ctx.fill();

        // light streaks for intensity
        ctx.strokeStyle = `rgba(255,255,255,${beamAlpha * 0.6})`;
        ctx.lineWidth = 2 + (1 - Math.abs(0.5 - t) * 2) * 6;
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(beamX + i * 6, -1000 + camera.y);
            ctx.lineTo(beamX + i * (6 + (1 - Math.abs(0.5 - t) * 2) * 10), by + 500);
            ctx.stroke();
        }

        ctx.restore();

        // set a transient flag to hide the player while the beam is active
        endEffect._hidePlayer = true;
    } else {
        endEffect._hidePlayer = false;
    }

    ctx.restore();
}

function resetGame() {
    // Helper: reset per-run state for a level array (currentLevel) so portals/orbs can be used again on restart
    // This version also prefers restoring to a permanent _origX/_origY (set at level load) so objects always return
    // to the exact positions they were when the level was loaded into memory.
    function resetRunState(arr) {
        if (!Array.isArray(arr)) return;

        // Helper: compute a stable per-level key used for storing collected coin markers.
        // Priority:
        //  - online level: gd_coins_<levelId>
        //  - main built-in level: gd_coins_main_<index>
        //  - custom/playtesting level: gd_coins_custom_<hash>
        function computeLevelKey() {
            try {
                if (selectedLevelIndex === -2 && selectedOnlineLevel && selectedOnlineLevel.id) {
                    return 'gd_coins_' + selectedOnlineLevel.id;
                } else if (typeof selectedLevelIndex === 'number' && selectedLevelIndex >= 0) {
                    return 'gd_coins_main_' + selectedLevelIndex;
                } else {
                    // fallback: hash the customLevel JSON to identify this custom/playtest level
                    const s = JSON.stringify(customLevel || []);
                    // simple non-cryptographic hash
                    let h = 2166136261 >>> 0;
                    for (let i = 0; i < s.length; i++) {
                        h ^= s.charCodeAt(i);
                        h = Math.imul(h, 16777619) >>> 0;
                    }
                    return 'gd_coins_custom_' + h;
                }
            } catch (e) {
                return 'gd_coins_custom_fallback';
            }
        }
        const levelKey = computeLevelKey();

        // types that should be reset every run (orbs/triggers), coins (6) are handled by persisted state now
        const singleUseTypes = new Set([3,15,16,17,18,19]); // orb types (coins excluded)
        const portalTriggeredMarkers = new Set([20,21,22,23,24,8,9,10,11,12,13,38,36,37,4,71]); // portals and gravity triggers that set flags (include swing type 38)

        for (const o of arr) {
            if (!o || typeof o !== 'object') continue;

            // Ensure a permanent original snapshot exists for this object so resets always restore exact load position.
            // This is created when the level is initially loaded into currentLevel (see resetGame adjustments).
            if (typeof o._origX === 'undefined') {
                o._origX = (typeof o.x === 'number') ? o.x : 0;
                o._origY = (typeof o.y === 'number') ? o.y : 0;
            }

            // restore active state for single-use pickups (allow reuse on restart) — coins handled below
            if (singleUseTypes.has(o.type)) {
                o.active = true;
                // clear per-run 'used' marker so orbs become usable again on restart
                if (o.type === 3 || o.type === 15 || o.type === 16 || o.type === 17 || o.type === 18 || o.type === 19) {
                    delete o._used;
                }
            }

            // For coins (type 6) we consult persistent storage and only enable the coin if the user hasn't collected it before.
            if (o.type === 6) {
                try {
                    // Use a key scoped to the level and the coin's position so the same coin doesn't reappear.
                    const coinId = `${levelKey}::${Math.round(o.x)}_${Math.round(o.y)}_${Math.round(o.w||TILE_SIZE)}_${Math.round(o.h||TILE_SIZE)}`;
                    const seen = localStorage.getItem(coinId);
                    // active = true only if not previously collected
                    o.active = !seen;
                } catch (e) {
                    // on any storage error fall back to enabling coin so level remains playable
                    o.active = true;
                }
            }

            // clear runtime-only markers so portals can trigger again
            if (portalTriggeredMarkers.has(o.type)) {
                delete o._wasTriggered;
                delete o._lastEntered;
                // ensure the portal can be reused after a reset (fixes swing portal not usable after restart)
                o.active = true;
            }

            // Restore original positions for any objects moved by move-triggers earlier in the run.
            // Prefer a stored permanent original (_origX/_origY) since it reflects the initial loaded positions.
            if (typeof o._movedOriginalX !== 'undefined') {
                try {
                    // first preference: permanent original from level load
                    if (typeof o._origX !== 'undefined') {
                        o.x = o._origX;
                        o.y = o._origY;
                    } else {
                        o.x = o._movedOriginalX;
                        o.y = o._movedOriginalY;
                    }
                } catch (e) { /* ignore restore errors */ }
                delete o._movedOriginalX;
                delete o._movedOriginalY;
            } else {
                // If the object wasn't moved this run but its runtime position deviated, restore to permanent snapshot
                if (typeof o._origX !== 'undefined') {
                    o.x = o._origX;
                    o.y = o._origY;
                }
            }

            // clear other ephemeral runtime flags
            delete o._fading;
            delete o.fadeProgress;
        }
    }

    // Endless mode: construct an initially empty runtime level and append a few random online segments.
    if (endlessModeActive) {
        // start with empty playfield and ensure segments buffer
        currentLevel = [];
        endlessSegments = [];
        endlessNextAppendX = 1200; // start segments ahead of spawn; player starts at x=100 so leave room
        // create a small lead-in empty ground so the player has safe starting area
        currentLevel.push({ x: 0, y: GROUND_Y - TILE_SIZE, w: TILE_SIZE * 8, h: TILE_SIZE, type: 1, active: true });
        // append a few segments ahead
        appendRandomOnlineSegment(endlessNextAppendX);
        endlessNextAppendX += ENDLESS_SEG_MAX_SEC * (BASE_SPEED * 60) + endlessSegmentPadding;
        appendRandomOnlineSegment(endlessNextAppendX);
        endlessNextAppendX += ENDLESS_SEG_MAX_SEC * (BASE_SPEED * 60) + endlessSegmentPadding;
        // buffer more proactively
        ensureEndlessBuffered(40);
        // Place player at start
        isEditable = false;
        player.x = 100; player.y = 8 * TILE_SIZE; player.vx = getSpeed(); player.vy = 0;
        player.w = TILE_SIZE - 4; player.h = TILE_SIZE - 4;
        player.angle = 0; player.gravityInverted = false; player.onGround = false; player.mode = 'cube'; player.trail = [];
        // mark endless run start time
        endlessStartTime = Date.now();
    }
    else if (isPlayTesting) { 
        currentLevel = JSON.parse(JSON.stringify(customLevel)); 
        editorTrail = []; 
        isEditable = true;
        // Ensure run-state is fresh for a playtest run
        resetRunState(currentLevel);
    } 
    else if (selectedLevelIndex === -2) {
        // Online level data and music index are handled in the level_details click handler before resetGame is called
        isPlayTesting = false;
        isEditable = false;
        // If currentLevel was loaded from an online level, ensure any runtime flags are cleared so portals/orbs are reusable after restart
        resetRunState(currentLevel);
    }
    else { 
        isEditable = false;
        // Built-in level logic with safety checks for the levels array
        if (selectedLevelIndex >= 0 && selectedLevelIndex < ALL_LEVELS.length) {
            const levelData = ALL_LEVELS[selectedLevelIndex];
            if (levelData && levelData.length > 0) {
                currentLevel = JSON.parse(JSON.stringify(levelData));
            } else if (selectedLevelIndex === 0) {
                currentLevel = JSON.parse(JSON.stringify(mainLevel));
            } else {
                currentLevel = [];
            }
        } else {
            currentLevel = [];
        }
        // Reset runtime-only state (so portals/orbs are fresh for the new run)
        resetRunState(currentLevel);
    }
    
    // Reset Dynamic Colors (keep background blue and floor consistent)
    gameBackgroundColor = '#004e92';
    gameFloorColor = '#002040';

    // Clear noclip penalty when leaving/re-entering the level (fresh run)
    noclipPenalty = 0;
    // Also clear the run-disqualification flag when starting a fresh run / leaving level.
    noclipRunDisqualified = 0;

    // Ensure gameplay begins at normal speed and clear any temporary multipliers
    MODS.speed = 1.0;
    player.speedMultiplier = 1.0;

    // Default spawn
    player.x = 100; player.y = 8 * TILE_SIZE; player.vx = getSpeed(); player.vy = 0;
    player.w = TILE_SIZE - 4; player.h = TILE_SIZE - 4;
    player.angle = 0; player.gravityInverted = false; player.onGround = false; player.mode = 'cube'; player.trail = []; player.bufferedJump = false;

    // If a start-position trigger (type 55) exists in the active level, use its first occurrence as spawn
    const findStartIn = (arr) => {
        if (!Array.isArray(arr)) return null;
        for (const o of arr) {
            if (o && o.type === 55) return o;
        }
        return null;
    };
    let startObj = null;
    // Prefer currentLevel (playtesting) then customLevel fallback
    startObj = findStartIn(currentLevel) || findStartIn(customLevel);
    if (startObj) {
        // place player centered on the trigger, slightly above its bottom so player sits as expected
        player.x = startObj.x + (startObj.w - player.w) / 2;
        player.y = startObj.y + startObj.h - player.h - 2;
    }

    // Snap camera Y to player on reset to prevent unwanted sliding transitions on every death
    const vHeight = canvas.height / renderScale;
    camera.y = player.y - (vHeight / 2) + (player.h / 2);
    const initialMaxCamY = GROUND_Y - vHeight;
    if (camera.y > initialMaxCamY) camera.y = initialMaxCamY;

    coinsCollected = 0; particles = []; frameCount = 0; if (gameState === 'dead') attempts++; 
    // Ensure endless mode flags cleared when doing a regular reset
    endlessModeActive = false;
    endlessStartTime = 0;
    // Clear the win-hide flag when restarting
    playerHiddenOnWin = false;
    gameState = 'playing';

    // Set a default music track for built-in levels if not playtesting or in online mode
    if (!isPlayTesting && selectedLevelIndex >= 0) {
        // If a specific music override exists for this main level, use it; otherwise fallback to default index mapping.
        if (typeof MAIN_LEVEL_MUSIC !== 'undefined' && MAIN_LEVEL_MUSIC.hasOwnProperty(selectedLevelIndex)) {
            const idx = MAIN_LEVEL_MUSIC[selectedLevelIndex];
            if (typeof idx === 'number' && idx >= 0 && idx < MUSIC_LIST.length) selectedMusicIndex = idx;
            else selectedMusicIndex = selectedLevelIndex % MUSIC_LIST.length;
        } else {
            selectedMusicIndex = selectedLevelIndex % MUSIC_LIST.length;
        }
    }

    // Always ensure the selected track is loaded and playing when starting any level
    loadSelectedMusic();
    try { 
        if (musicAudio) {
            // Standard GD speed mapping: time = x_position / pixelsPerSecond
            const pixelsPerSecond = BASE_SPEED * 60;
            const startTime = player.x / pixelsPerSecond;
            
            const setSeek = () => {
                musicAudio.currentTime = Math.max(0, startTime);
                musicAudio.playbackRate = MODS.speed || 1.0;
                musicAudio.play().catch(() => {
                    console.log("Audio play blocked - needs user gesture");
                });
            };

            if (musicAudio.readyState >= 1) {
                setSeek();
            } else {
                musicAudio.addEventListener('loadedmetadata', setSeek, { once: true });
            }
        }
    } catch(e){}

    // The editor's visual progress line should only be active if explicitly triggered in the editor,
    // not during actual level gameplay (including playtesting).
    isMusicLineActive = false;
}
function drawLoadingScreen() {
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    
    // Use the same background as the main menu
    drawBackground(menuScrollX, 0, false, 1, GROUND_Y - TILE_SIZE * 3, 0.5);

    // Title
    ctx.fillStyle = "#00FF00";
    ctx.font = "bold 32px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("GEOMETRY DASH", vWidth/2, vHeight/2 - 60);

    // Bar
    const barW = 300, barH = 20;
    const barX = (vWidth - barW)/2, barY = vHeight/2;
    ctx.strokeStyle = "#fff";
    ctx.strokeRect(barX, barY, barW, barH);
    ctx.fillStyle = "#00FF00";
    ctx.fillRect(barX + 2, barY + 2, (barW - 4) * loadingProgress, barH - 4);

    // Percentage
    ctx.fillStyle = "white";
    ctx.font = "14px Segoe UI";
    ctx.fillText(Math.floor(loadingProgress * 100) + "%", vWidth/2, barY + barH + 20);

    // Credits
    ctx.fillStyle = "#aaa";
    ctx.font = "12px Segoe UI";
    ctx.fillText("Game by ShadowMeadow883", vWidth/2, vHeight - 60);
    ctx.fillText("Original game by RopTopGames", vWidth/2, vHeight - 40);

    if (loadingProgress >= 1) {
        ctx.fillStyle = "white";
        ctx.font = "bold 18px Segoe UI";
        ctx.fillText("PRESS ANY BUTTON TO CONTINUE", vWidth/2, vHeight/2 + 80);
    }

    // draw profile modal on top if open
    if (isProfileModalOpen) {
        drawProfileModal();
    }
}

function computeListsHitAreas() {
    // Recompute lists panel geometry and per-item button areas (matches drawLists layout).
    // Returns an object: { back:{x,y,w,h}, create:{x,y,w,h}, items: [ { view:{}, edit:{}, del:{} }, ... ] }
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    const w = Math.min(720, vWidth - 80);
    const h = Math.min(480, vHeight - 120);
    const x = (vWidth - w) / 2;
    const y = (vHeight - h) / 2;

    const areas = {};
    areas.back = { x: x + 12, y: y + 12, w: 80, h: 36 };
    areas.create = { x: x + w - 140, y: y + 12, w: 120, h: 36 };

    const listX = x + 24;
    const baseListY = y + 72;
    const rowH = 42;
    const gap = 8;
    const items = levelLists || [];
    areas.items = [];
    // clamp listsScroll similar to drawLists
    const contentH = items.length * (rowH + gap);
    const visibleH = Math.min(420, vHeight - 120);
    const maxScroll = Math.max(0, contentH - visibleH);
    let ls = listsScroll;
    if (ls < 0) ls = 0;
    if (ls > maxScroll) ls = maxScroll;

    for (let i = 0; i < items.length; i++) {
        const ry = baseListY + i * (rowH + gap) - ls;
        const btnW = 80, btnH = 30;
        const viewX = x + w - 48 - btnW - 8;
        const editX = viewX - (btnW + 8);
        const delX = editX - (btnW + 8);
        areas.items[i] = {
            view: { x: viewX, y: ry + 6, w: btnW, h: btnH, idx: i },
            edit: { x: editX, y: ry + 6, w: btnW, h: btnH, idx: i },
            del:  { x: delX,  y: ry + 6, w: btnW, h: btnH, idx: i }
        };
    }
    return areas;
}

function drawLists() {
    // Simple lists browser (owner-created lists). Renders a centered panel with lists and actions.
    // NOTE: removed inner ctx.scale(renderScale, renderScale) to avoid double-scaling (draw is already scaled).
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;

    // background tint (use virtual coordinates)
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, vWidth, vHeight);

    const w = Math.min(720, vWidth - 80);
    const h = Math.min(480, vHeight - 120);
    const x = (vWidth - w) / 2;
    const y = (vHeight - h) / 2;

    // panel
    ctx.fillStyle = "rgba(10,10,10,0.95)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#00FFFF";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL LISTS", x + w / 2, y + 36);

    // Back button
    ctx.fillStyle = "#444";
    ctx.fillRect(x + 12, y + 12, 80, 36);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(x + 12, y + 12, 80, 36);
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px Segoe UI"; ctx.fillText("BACK", x + 12 + 40, y + 12 + 24);

    // expose hit area so existing input logic can pick it up (use same unscaled coords)
    if (!ctx._listsAreas) ctx._listsAreas = {};
    ctx._listsAreas.back = { x: x + 12, y: y + 12, w: 80, h: 36 };

    // Create button (owner-only)
    const createX = x + w - 140, createY = y + 12;
    ctx.fillStyle = "#FFA500";
    ctx.fillRect(createX, createY, 120, 36);
    ctx.strokeStyle = "#fff"; ctx.strokeRect(createX, createY, 120, 36);
    ctx.fillStyle = "#000"; ctx.font = "bold 14px Segoe UI"; ctx.fillText("CREATE LIST", createX + 60, createY + 24);
    ctx._listsAreas.create = { x: createX, y: createY, w: 120, h: 36 };

    // list items
    const listX = x + 24;
    // Apply scrolling offset so drawn rows match input hit testing (which uses listsScroll)
    const baseListY = y + 72;
    ctx.font = "bold 16px Segoe UI";
    const items = levelLists || [];
    if (items.length === 0) {
        ctx.fillStyle = "#ccc";
        ctx.font = "14px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText("No lists yet.", x + w / 2, baseListY + 30);
        ctx.textAlign = "start";
        // ensure no stale _listsAreas.items remain
        ctx._listsAreas.items = [];
    } else {
        ctx.fillStyle = "#fff";
        // Prepare the items array for hit areas, clear previous to avoid stale entries
        ctx._listsAreas.items = [];
        const rowH = 42;
        const gap = 8;
        // compute content height and clamp listsScroll (just in case)
        const contentH = items.length * (rowH + gap);
        const visibleH = Math.min(420, vHeight - 120);
        const maxScroll = Math.max(0, contentH - visibleH);
        if (listsScroll < 0) listsScroll = 0;
        if (listsScroll > maxScroll) listsScroll = maxScroll;

        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const rx = listX;
            // subtract listsScroll so items draw at the same vertical positions that input uses
            const ry = baseListY + i * (rowH + gap) - listsScroll;

            // Skip rows that fall completely outside the panel visible area (minor optimization)
            if (ry + rowH < baseListY || ry > baseListY + visibleH) {
                // still create placeholder in ctx._listsAreas array to preserve index alignment
                ctx._listsAreas.items[i] = null;
                continue;
            }

            // card
            ctx.fillStyle = "rgba(255,255,255,0.03)";
            ctx.fillRect(rx, ry, w - 48, rowH);
            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            ctx.strokeRect(rx, ry, w - 48, rowH);
            // text + difficulty icon
            ctx.fillStyle = "#fff";
            ctx.font = "bold 14px Segoe UI";
            ctx.textAlign = "left";
            const diff = it.difficulty || "NA";
            // draw difficulty face if available
            const diffImg = DIFF_ICONS[diff] || null;
            const iconSize = 28;
            ctx.save();
            if (diffImg && diffImg.complete) {
                ctx.drawImage(diffImg, rx + 6, ry + 7, iconSize, iconSize);
            } else {
                // fallback small colored square
                ctx.fillStyle = '#666';
                ctx.fillRect(rx + 6, ry + 7, iconSize, iconSize);
            }
            ctx.restore();
            ctx.fillStyle = "#fff";
            ctx.fillText((it.name || "Untitled List") + " — " + ((it.level_ids || []).length) + " levels", rx + 6 + iconSize + 8, ry + 26);

            // view and edit buttons
            const btnW = 80, btnH = 30;
            const viewX = x + w - 48 - btnW - 8;
            ctx.fillStyle = "#00BFFF";
            ctx.fillRect(viewX, ry + 6, btnW, btnH);
            ctx.strokeStyle = "#fff"; ctx.strokeRect(viewX, ry + 6, btnW, btnH);
            ctx.fillStyle = "#000"; ctx.font = "bold 12px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("VIEW", viewX + btnW / 2, ry + 6 + 20);
            // edit button (if owner)
            const editX = viewX - (btnW + 8);
            ctx.fillStyle = "#FFA500";
            ctx.fillRect(editX, ry + 6, btnW, btnH);
            ctx.strokeStyle = "#fff"; ctx.strokeRect(editX, ry + 6, btnW, btnH);
            ctx.fillStyle = "#000"; ctx.fillText("EDIT", editX + btnW / 2, ry + 6 + 20);

            // delete button (owner only) placed left of edit
            const delX = editX - (btnW + 8);
            ctx.fillStyle = "#FF4444";
            ctx.fillRect(delX, ry + 6, btnW, btnH);
            ctx.strokeStyle = "#fff"; ctx.strokeRect(delX, ry + 6, btnW, btnH);
            ctx.fillStyle = "#fff"; ctx.fillText("DEL", delX + btnW / 2, ry + 6 + 20);

            // expose areas for input handling to reuse existing logic
            ctx._listsAreas.items[i] = {
                view: { x: viewX, y: ry + 6, w: btnW, h: btnH, idx: i },
                edit: { x: editX, y: ry + 6, w: btnW, h: btnH, idx: i },
                del: { x: delX, y: ry + 6, w: btnW, h: btnH, idx: i }
            };
        }
    }
}

function draw(interpolationAlpha) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gameState === 'loading' || gameState === 'press_to_start') {
        ctx.save();
        ctx.scale(renderScale, renderScale);
        drawLoadingScreen();
        ctx.restore();
        return;
    }

    if (gameState === 'editor') {
        drawEditor();
        ctx.save(); ctx.scale(renderScale, renderScale); drawModMenu(); ctx.restore();
        // Transition overlay
        if (transitionData.active) {
            ctx.fillStyle = `rgba(0,0,0,${transitionData.alpha})`;
            ctx.fillRect(0,0,canvas.width, canvas.height);
        }
        return;
    }

    ctx.save(); ctx.scale(renderScale, renderScale);

    if (gameState === 'menu') drawMenu();
    else if (gameState === 'skins') drawSkinsMenu();
    else if (gameState === 'level_select') drawLevelSelect();
    else if (gameState === 'online_levels') drawOnlineLevels();
    else if (gameState === 'leaderboard') drawLeaderboard();
    else if (gameState === 'level_details') drawLevelDetails();
    else if (gameState === 'level_leaderboard') drawLevelLeaderboard();
    else if (gameState === 'level_comments') drawLevelComments();
    else if (gameState === 'settings') drawSettingsMenu();
    else if (gameState === 'lists') drawLists();
    else if (gameState === 'gddp') drawGDDP(); // Global GDDP packs/ranks UI
    else if (gameState === 'hall_of_fame') drawHallOfFame();
    else if (gameState === 'endless_mode') drawEndless(); // new endless mode view
    else if (gameState === 'daily') drawDaily(); // daily levels UI
    else if (gameState === 'daily') drawDaily(); // daily levels UI
    else if (gameState === 'paused') {
        // still render the game behind the pause menu for context
        drawGame(interpolationAlpha);
        drawPauseMenu();
    } else {
        // always render the game view
        drawGame(interpolationAlpha);
        // show death/win overlay when applicable
        if (gameState === 'dead' || gameState === 'won') {
            drawDeathMenu();
        }
    }

    drawModMenu();
    ctx.restore();

    // Transition overlay for non-editor states
    if (transitionData.active) {
        ctx.fillStyle = `rgba(0,0,0,${transitionData.alpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}
let lastTime = 0;
let physicsAccMs = 0; // accumulator for fixed-step physics
let currentFPS = 60; // smoothed FPS value shown on screen

function gameLoop(timestamp) {
    if (!lastTime) { lastTime = timestamp; requestAnimationFrame(gameLoop); return; }
    
    // Precise frame delta
    let rawElapsed = timestamp - lastTime;
    if (rawElapsed > 100) rawElapsed = 16.67; // Cap spiral of death

    // compute instantaneous FPS and smooth it slightly for a stable readout
    if (rawElapsed > 0) {
        const instFPS = 1000 / rawElapsed;
        currentFPS = currentFPS * 0.96 + instFPS * 0.04;
    }

    // enforce visual frame limiting (0 = unlimited/vsync)
    const interval = targetFPS > 0 ? (1000 / targetFPS) : 0;
    if (targetFPS > 0 && rawElapsed < interval - 0.5) { 
        requestAnimationFrame(gameLoop);
        return;
    }

    lastTime = timestamp;

    // Fixed-step physics: accumulate elapsed ms and step in 1/60s slices
    const stepMs = 16.6666666667; 
    physicsAccMs += rawElapsed;
    if (physicsAccMs > 100) physicsAccMs = 100;

    let pendingJump = jumpPressed;
    let physicsSteps = 0;
    
    while (physicsAccMs >= stepMs) {
        // Capture previous grounded state and position for pixel-perfect visual interpolation and input gating
        player.prevOnGround = player.onGround;
        // Capture previous position for pixel-perfect visual interpolation
        player.prevX = player.x;
        player.prevY = player.y;
        
        // Also capture peer positions for interpolation if enabled
        if (MODS.multiplayer) {
            for (const id in room.presence) {
                const p = room.presence[id];
                p._prevX = p.x; p._prevY = p.y;
            }
        }

        const dt = 1; 
        if (gameState === 'loading') {
            // Compute loading progress from actual assets rather than a fixed timer.
            loadingProgress = computeLoadingProgress();

            // Small safety: never regress below previous visible progress to avoid flicker if assets temporarily appear not ready.
            loadingProgress = Math.max(loadingProgress, Math.min(1, loadingProgress));

            // When assets report fully ready, transition to press_to_start.
            if (loadingProgress >= 1) {
                loadingProgress = 1;
                gameState = 'press_to_start';
            }
        }
        menuScrollX += 3 * dt;
        if (editorMessageTimer > 0) editorMessageTimer -= dt;

        // --- MENU AMBIENT UPDATES ---
        if (gameState === 'menu') {
            if (performance.now() > nextMenuIconSpawn) {
                // Spawn icon always from the left so it travels rightward across the screen.
                const vWidth = canvas.width / renderScale;
                // Use the same lowered ground as the main menu (one tile lower offset used in drawMenu)
                const menuGroundY = GROUND_Y - TILE_SIZE * 1;
                // larger size range, position so the icon sits prominently above the ground line (centered)
                const size = 36 + Math.random() * 12; // increased spawn size for menu icons

                // Add simple physics state for jumping behavior (vy, onGround)
                menuAmbientIcons.push({
                    x: -140, // start off-screen left
                    y: menuGroundY - (size / 2),
                    vx: 3.5, // horizontal speed
                    vy: 0,   // vertical speed
                    size: size,
                    angle: 0,      // current rotation (radians)
                    _rotTarget: 0, // rotation target to animate toward when jumping
                    onGround: true,
                    // small jitter cooldown to avoid immediate repeated jumps (ms)
                    jumpCooldown: 200 + Math.random() * 1200,
                    lastJumpAt: performance.now()
                });
                // spawn at a consistent interval with a bit of variance
                nextMenuIconSpawn = performance.now() + 3500 + Math.random() * 2500;
            }
            for (let i = menuAmbientIcons.length - 1; i >= 0; i--) {
                const icon = menuAmbientIcons[i];
                // compute local menu ground Y each frame (matches drawMenu ground offset)
                const menuGroundY = GROUND_Y - TILE_SIZE * 1;

                // horizontal movement
                icon.x += icon.vx * dt;

                // vertical physics: gravity + integration
                icon.vy += BASE_GRAVITY * dt;
                icon.y += icon.vy * dt;

                // ground collision and random jump trigger (small probability or cooldown based)
                const bottomY = icon.y + icon.size / 2;
                if (bottomY >= menuGroundY) {
                    // snap to ground
                    icon.y = menuGroundY - icon.size / 2;
                    if (!icon.onGround) {
                        icon.onGround = true;
                        icon.vy = 0;
                        icon.lastJumpAt = performance.now();
                    } else {
                        // attempt a random jump occasionally, also respect cooldown to prevent continuous hopping
                        const now = performance.now();
                        const cooldownPassed = (now - (icon.lastJumpAt || 0)) > icon.jumpCooldown;
                        // make jump chance proportional to dt so it behaves consistently across frame rates
                        const jumpChance = 0.012 * dt; // adjusted small probability per physics frame
                        if (cooldownPassed && Math.random() < jumpChance) {
                            // perform a jump impulse similar in feel to player (randomized)
                            icon.vy = -8 - Math.random() * 6;
                            icon.onGround = false;
                            icon.lastJumpAt = now;
                            // schedule a 180deg rotation target (keep it additive)
                            icon._rotTarget = (typeof icon._rotTarget === 'number' ? icon._rotTarget : (icon.angle || 0)) + Math.PI;
                            // set a new cooldown to avoid jitter
                            icon.jumpCooldown = 400 + Math.random() * 1200;
                        }
                    }
                } else {
                    icon.onGround = false;
                }

                // Rotate towards target using the same player rotation speed (frame-step clamped) so flips take the same time as player rotation
                if (typeof icon._rotTarget === 'number') {
                    if (typeof icon.angle !== 'number') icon.angle = 0;
                    // rotation speed per physics step (getRotationSpeed gives radians per unit; dt is in our physics units)
                    const maxStep = getRotationSpeed() * dt;
                    let delta = icon._rotTarget - icon.angle;
                    // normalize delta to -PI..PI to rotate the shorter direction
                    while (delta > Math.PI) delta -= Math.PI * 2;
                    while (delta < -Math.PI) delta += Math.PI * 2;
                    if (Math.abs(delta) <= maxStep) {
                        icon.angle = icon._rotTarget;
                        // clear target once reached to avoid tiny oscillations
                        delete icon._rotTarget;
                    } else {
                        icon.angle += Math.sign(delta) * maxStep;
                    }
                }

                const vWidth = canvas.width / renderScale;
                if (icon.x < -400 || icon.x > vWidth + 400) menuAmbientIcons.splice(i, 1);
            }
        } else {
            menuAmbientIcons = [];
        }

        // --- TRANSITION LOGIC ---
        if (transitionData.active) {
            const transSpeed = 0.08;
            if (transitionData.mode === 'out') {
                transitionData.alpha += transSpeed * dt;
                if (transitionData.alpha >= 1) {
                    transitionData.alpha = 1;
                    gameState = transitionData.targetState;
                    if (transitionData.onMidTransition) transitionData.onMidTransition();
                    transitionData.mode = 'in';
                }
            } else if (transitionData.mode === 'in') {
                transitionData.alpha -= transSpeed * dt;
                if (transitionData.alpha <= 0) {
                    transitionData.alpha = 0;
                    transitionData.active = false;
                    transitionData.mode = 'none';
                }
            }
        }

        if (gameState === 'playing' || gameState === 'dying') {
            if (gameState === 'dying') {
                deathTimer -= dt;
                if (deathTimer <= 0) {
                    // If auto-restart is enabled in settings, immediately reset the run instead of showing death menu
                    if (MODS.autoRestart) {
                        resetGame();
                    } else {
                        gameState = 'dead';
                    }
                }
            }
            frameCount++;
            // Increment playtime (1/60th of a second)
            totalPlaytime += (1/60);
            
            // CBF: Check for inputs that occurred within the time window of this specific physics step
            // This physics step covers the time range: [currentTime - physicsAccMs, currentTime - physicsAccMs + stepMs]
            const stepStartTime = timestamp - physicsAccMs;
            const stepEndTime = stepStartTime + stepMs;
            
            // Find inputs in the queue that fell inside this step's window
            let firstInputTime = -1;
            while(inputQueue.length > 0 && inputQueue[0] < stepEndTime) {
                const t = inputQueue.shift();
                if (t >= stepStartTime && firstInputTime === -1) {
                    firstInputTime = t;
                }
            }

            if (firstInputTime !== -1) {
                // True CBF: Split the physics step at the exact millisecond the click happened
                const subDt = (firstInputTime - stepStartTime) / stepMs;
                // 1. Update player for the fraction of time BEFORE the click
                if (subDt > 0) updatePlayer(subDt);
                // 2. Trigger the jump/action at the exact micro-frame
                playerJump();
                // 3. Update player for the remaining fraction of time AFTER the click
                if (subDt < 1) updatePlayer(1 - subDt);
                pendingJump = false; // consumed
            } else {
                // Standard step if no mid-frame click occurred
                if (pendingJump) {
                    playerJump();
                    pendingJump = false;
                }
                updatePlayer(dt);
            }
            // spawn occasional ambient particles using dt
            if (Math.random() < 0.3 * dt) {
                const vWidth = canvas.width / renderScale;
                const vHeight = canvas.height / renderScale;
                // gentle background particles: small squares, subtle motion, match background color
                particles.push({
                    x: camera.x + vWidth + Math.random() * 50,
                    y: camera.y + Math.random() * vHeight,
                    vx: (Math.random() - 0.5) * 0.6, // much gentler horizontal movement
                    vy: (Math.random() - 0.5) * 0.6, // much gentler vertical movement
                    life: 1.0,
                    decay: 0.003 + Math.random() * 0.006, // slower fade
                    color: gameBackgroundColor, // match dynamic background color
                    size: 1 + Math.random() * 2, // small squares
                    bg: true // mark as background particle so we render as square
                });
            }
        }

        // Update particles & fades in fixed-step
        if (gameState !== 'paused' && MODS.particles !== false) updateParticles(dt);
        
        if (screenShake > 0) screenShake *= Math.pow(0.9, dt);
        updateColorFades(dt);

        // Music-driven pulsing for decorations: sample analyser and update per-type DECO_PULSE like a visualizer
        if (analyserNode && freqData) {
            try {
                // Throttle heavy analyser processing to run only once every ANALYSER_SKIP physics frames.
                analyserTick = (analyserTick + 1) | 0;
                if (analyserTick % ANALYSER_SKIP === 0) {
                    analyserNode.getByteFrequencyData(freqData);

                    // define simple bands (bass, low-mid, mid, high) from analyser bins
                    const bins = freqData.length;
                    const bandRanges = [
                        { name: 'bass', start: 1, end: Math.max(1, Math.floor(bins * 0.06)) },
                        { name: 'lowmid', start: Math.max(2, Math.floor(bins * 0.06)) + 1, end: Math.max(2, Math.floor(bins * 0.14)) },
                        { name: 'mid', start: Math.max(3, Math.floor(bins * 0.14)) + 1, end: Math.max(4, Math.floor(bins * 0.35)) },
                        { name: 'high', start: Math.max(5, Math.floor(bins * 0.35)) + 1, end: bins - 1 }
                    ];

                    const bandVals = {};
                    for (const br of bandRanges) {
                        let s = 0, c = 0;
                        for (let i = br.start; i <= Math.min(br.end, bins - 1); i++) { s += freqData[i]; c++; }
                        bandVals[br.name] = c > 0 ? (s / c) / 255 : 0;
                    }

                    // overall avg fallback
                    const avg = (bandVals.bass + bandVals.lowmid + bandVals.mid + bandVals.high) / 4;
                    decoPulse += (avg - decoPulse) * 0.12;
                    decoPulse = Math.max(0, Math.min(1, decoPulse));

                    // Helper: map a deco type to a preferred band in a deterministic way so all deco types pulse
                    const mapTypeToBand = (type) => {
                        // spread types across bands by simple modulus so every deco type has some reactive band
                        const mod = type % 4;
                        if (mod === 0) return 'bass';
                        if (mod === 1) return 'lowmid';
                        if (mod === 2) return 'mid';
                        return 'high';
                    };

                    // Update DECO_PULSE for every decoration type available in DECO_MAP so all pulse to the music.
                    const decoKeys = Object.keys(DECO_MAP).map(k => parseInt(k, 10)).filter(n => !isNaN(n));
                    for (const typeId of decoKeys) {
                        // choose band and compute raw energy (fall back to avg if band missing)
                        const band = mapTypeToBand(typeId);
                        const raw = bandVals[band] || avg || 0;
                        // perceptual scaling + smoothing
                        const pulseTarget = Math.min(1, Math.sqrt(raw) * 1.25);
                        if (!DECO_PULSE[typeId]) DECO_PULSE[typeId] = 0;
                        DECO_PULSE[typeId] += (pulseTarget - DECO_PULSE[typeId]) * 0.18;
                        // clamp
                        if (DECO_PULSE[typeId] < 0) DECO_PULSE[typeId] = 0;
                        if (DECO_PULSE[typeId] > 1.0) DECO_PULSE[typeId] = 1.0;
                    }
                } else {
                    // Between analyser updates, gently decay the pulses to avoid popping values.
                    decoPulse = Math.max(0, decoPulse * 0.98);
                    for (const k in DECO_PULSE) DECO_PULSE[k] = Math.max(0, (DECO_PULSE[k] || 0) * 0.98);
                }
            } catch (e) {
                // analyser read failed: gently decay both the aggregate and per-type pulses
                decoPulse = Math.max(0, decoPulse * 0.95);
                for (const k in DECO_PULSE) DECO_PULSE[k] = Math.max(0, DECO_PULSE[k] * 0.92);
            }
        } else {
            // slowly decay pulse when no analyser
            decoPulse = Math.max(0, decoPulse * 0.96);
            for (const k in DECO_PULSE) DECO_PULSE[k] = Math.max(0, (DECO_PULSE[k] || 0) * 0.92);
        }

        // Update presence to clear location when not playing
        if (Math.floor(menuScrollX) % 180 === 0 && gameState !== 'playing' && gameState !== 'dying' && gameState !== 'ending' && currentUser) {
            room.updatePresence({ levelId: "menu", progress: 0 });
        }

        // Update rotating saws (type 30) angles for both current and custom level arrays
        const updateSaws = (arr) => {
            if (!Array.isArray(arr)) return;
            for (const o of arr) {
                if (o && o.type === 30) {
                    if (typeof o._angle === 'undefined') o._angle = 0;
                    if (typeof o.rotationSpeed === 'undefined') o.rotationSpeed = 0.48; // ~27.5 deg/frame at 60fps
                    o._angle += (o.rotationSpeed || 0.48) * dt;
                    if (o._angle > Math.PI * 2) o._angle -= Math.PI * 2;
                }
            }
        };
        updateSaws(currentLevel);
        updateSaws(customLevel);

        // Update rotating orb angles for green (17) and black (19) so they visually spin during play/editor.
        // Black orb rotates faster than green; other orb types are left static.
        const updateOrbs = (arr) => {
            if (!Array.isArray(arr)) return;
            for (const o of arr) {
                if (!o) continue;
                if (o.type === 17 || o.type === 19) {
                    // initialize per-object angle and rotation speed if missing
                    if (typeof o._angle === 'undefined') o._angle = 0;
                    if (typeof o._rotationSpeed === 'undefined') {
                        // green: slow; black: faster (halved)
                        o._rotationSpeed = (o.type === 19) ? 0.09 : 0.04; // radians per physics step (reduced)
                    }
                    o._angle += o._rotationSpeed * dt;
                    if (o._angle > Math.PI * 2) o._angle -= Math.PI * 2;
                }
            }
        };
        updateOrbs(currentLevel);
        updateOrbs(customLevel);

        // Move the music preview line in fixed-step physics to match player horizontal speed,
        // and adjust its local speed based on the most recently passed speed portal.
        if (isMusicLineActive) {
            let activeMultiplier = 1.0;
            let bestX = -1;
            const findLastPortal = (arr) => {
                if (!Array.isArray(arr)) return;
                for (const o of arr) {
                    if (o && o.type >= 20 && o.type <= 24) {
                        const cx = o.x + (o.w || TILE_SIZE) / 2;
                        if (musicLineX >= cx && cx > bestX) {
                            bestX = cx;
                            if (o.type === 20) activeMultiplier = 0.8;
                            else if (o.type === 21) activeMultiplier = 1.0;
                            else if (o.type === 22) activeMultiplier = 1.3;
                            else if (o.type === 23) activeMultiplier = 1.6;
                            else if (o.type === 24) activeMultiplier = 2.0;
                        }
                    }
                }
            };
            findLastPortal(currentLevel);
            findLastPortal(customLevel);

            // Advance by current speed scaled by the active portal multiplier
            musicLineX += (BASE_SPEED * (MODS.speed || 1.0) * activeMultiplier) * dt;

            // If audio ended or we passed level bounds, stop preview playback
            if (musicAudio && (musicAudio.ended || musicLineX > getLevelWidth())) {
                isMusicLineActive = false;
                try { musicAudio.pause(); musicAudio.currentTime = 0; } catch (e) {}
            }
        }

        physicsAccMs -= stepMs;
        physicsSteps++;
    }

    // clear the external jump flag and input queue only after they've been processed
    if (physicsSteps > 0) {
        jumpPressed = false;
        // Any inputs older than the current frame are stale
        const now = performance.now();
        while(inputQueue.length > 0 && inputQueue[0] < now - 100) inputQueue.shift();
    }

    // music fade handling (timing in ms, can remain as wall-clock)
    if (musicFade && musicFade.active && musicAudio) {
        const now = performance.now();
        const remaining = musicFade.endTime - now;
        const duration = musicFade.duration || 1500;
        if (remaining <= 0) {
            try { musicAudio.volume = 0; } catch (e) {}
            musicFade.active = false;
            if (typeof musicFade.onComplete === 'function') {
                try { musicFade.onComplete(); } catch (e) {}
                musicFade.onComplete = null;
            }
        } else {
            const elapsed = duration - remaining;
            const t = Math.min(1, Math.max(0, elapsed / duration));
            const newVol = (musicFade.startVol || 1.0) * (1 - t);
            try { musicAudio.volume = Math.max(0, Math.min(1, newVol)); } catch (e) {}
        }
    }

    // If an ending effect is active, advance its timer and finalize when done.
    if (endEffect.active) {
        // subtract physicsSteps worth of frames (if physicsSteps is available) otherwise step by 1
        // physicsSteps variable exists earlier in the loop scope; fall back if undefined.
        try {
            const stepDecay = (typeof physicsSteps !== 'undefined' && physicsSteps > 0) ? physicsSteps : 1;
            endEffect.timer -= stepDecay;
        } catch (e) {
            endEffect.timer -= 1;
        }

        // During ending, slowly damp player movement for cinematic
        player.vx *= 0.98;
        player.vy *= 0.98;

        if (endEffect.timer <= 0) {
            endEffect.active = false;
            // finalize: mark won and start music fade
            gameState = 'won';

            try {
                if (musicAudio && !musicAudio.paused) {
                    if (!musicFade.active) {
                        musicFade.active = true;
                        musicFade.startVol = musicAudio.volume || 1.0;
                        musicFade.duration = 1500;
                        musicFade.endTime = performance.now() + musicFade.duration;
                        musicFade.onComplete = () => {
                            try { musicAudio.pause(); musicAudio.currentTime = 0; } catch (e) {}
                        };
                    }
                }
            } catch (e) {}
            // spawn celebratory particles
            for (let i = 0; i < 40; i++) {
                particles.push({
                    x: camera.x + (Math.random() * (canvas.width / renderScale)),
                    y: camera.y + (Math.random() * (canvas.height / renderScale)),
                    vx: (Math.random() - 0.5) * 6,
                    vy: -Math.random() * 6,
                    life: 1.0,
                    decay: 0.02 + Math.random() * 0.03,
                    color: Math.random() > 0.5 ? '#00FFFF' : '#FFD700',
                    size: 2 + Math.random() * 3
                });
            }
        }
    }

    // Calculate interpolation alpha for smooth rendering between physics steps
    const interpolationAlpha = Math.max(0, Math.min(1, physicsAccMs / stepMs));

    // Draw once per animation frame (visuals remain tied to requestAnimationFrame)
    // Detect gameState transitions and play/pause menu music appropriately
    if (gameState !== lastGameState) {
        try {
            // States that should use the menu music as ambient: menu, skins, level select, level details, online levels, leaderboard, settings
            const MUSIC_STATES = new Set(['menu', 'skins', 'level_select', 'level_details', 'online_levels', 'leaderboard', 'settings']);
            if (MUSIC_STATES.has(gameState)) {
                // start menu music when entering a menu-like screen
                MENU_MUSIC.play().catch(()=>{});
            } else {
                // stop menu music when leaving any of those screens
                MENU_MUSIC.pause();
                try { MENU_MUSIC.currentTime = 0; } catch (e) {}
            }
        } catch (e) {}
        lastGameState = gameState;
    }

    draw(interpolationAlpha);

    // If ending effect active, render its overlay after main draw so it sits above game visuals.
    if (endEffect.active) {
        ctx.save();
        ctx.scale(renderScale, renderScale);
        drawEndEffect();
        ctx.restore();
    }

    requestAnimationFrame(gameLoop);
}

// Minimal game drawing to show play state (keeps consistent with editor/game)
function drawGame(alpha = 1.0) {
    // Apply screen shake to the context
    if (screenShake > 0.1) {
        const sx = (Math.random() - 0.5) * screenShake;
        const sy = (Math.random() - 0.5) * screenShake;
        ctx.translate(sx, sy);
    }

    // Interpolated positions for rendering to eliminate "snappy" fixed-step stutter
    const renderX = (typeof player.prevX === 'number') ? player.prevX + (player.x - player.prevX) * alpha : player.x;
    const renderY = (typeof player.prevY === 'number') ? player.prevY + (player.y - player.prevY) * alpha : player.y;

    // Basic camera follow (smooth/eased follow with vertical centering and clamp)
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;

    // Vertical camera offset (positive moves camera down / shows more ground)
    // Reduced so the camera centers closer to the player (less downward bias).
    const CAMERA_Y_OFFSET = 120;

    // desired targets: use interpolated positions for the camera to match player motion exactly
    const targetX = renderX - 200;
    // apply global camera Y offset so the camera sits lower and shows more ground
    const targetY = renderY - (vHeight / 2) + (player.h / 2) + CAMERA_Y_OFFSET;

    // Smooth camera follow. To make it frame-rate independent on PC, 
    // we use a simplified time-weighted lerp based on typical 60fps smoothing.
    // Increase base smoothing factor so camera follows player more tightly (snappier, less lag)
    const CAMERA_SMOOTH_BASE = 0.28;
    // On high-refresh screens, smoothing happens more often, so we dampen the per-frame factor
    const smoothFactor = 1 - Math.pow(1 - CAMERA_SMOOTH_BASE, 60 / Math.max(1, currentFPS));
    
    const lerpFunc = (a, b, t) => a + (b - a) * t;
    // Remove horizontal smoothing: snap camera.x directly to the target X for immediate tracking
    camera.x = targetX;
    camera.y = lerpFunc(camera.y, targetY, smoothFactor);

    // clamp so camera doesn't go negative on the left
    if (camera.x < 0) camera.x = 0;

    // Prevent the camera from moving "under" the ground while keeping smooth motion:
    // Adjust camera clamp to see the floor line. We want the floor (at GROUND_Y) to be visible inside the viewport,
    // roughly at 88% screen height, rather than exactly at the bottom edge.
    const floorVisibilityBuffer = vHeight * 0.12; 
    const maxCamY = (GROUND_Y + floorVisibilityBuffer) - vHeight;
    if (camera.y > maxCamY) camera.y = maxCamY;

    // Draw the dynamic background so color-trigger fades affect the playing view
    ctx.save();
    ctx.scale(1,1);
    // drawBackground expects offsetX, offsetY and drawGrid flag; no grid while playing
    // Use a smaller textureScale (0.5) for gameplay so ground/background textures appear smaller in-play
    drawBackground(camera.x, camera.y, false, 1, undefined, 0.5);
    // Event overlays during play (subtle decorative elements)
    try { drawEventOverlays(); } catch(e) {}
    ctx.translate(-camera.x, -camera.y);

    // Draw a Geometry Dash–style white ground line that sits flush on the ground and follows the player's X
    (function(){
        const lineWorldY = GROUND_Y; // align exactly with the ground
        const playerCenterX = player.x + player.w / 2;

        // asymmetric span so the right fades out more (player-centered)
        const spanLeft = playerCenterX - 420;
        const spanRight = playerCenterX + 760;

        // sharper gradient with a narrow bright core for a crisp GD look
        const grad = ctx.createLinearGradient(spanLeft, 0, spanRight, 0);
        grad.addColorStop(0.0, 'rgba(255,255,255,0.00)');
        grad.addColorStop(0.40, 'rgba(255,255,255,0.06)');
        grad.addColorStop(0.49, 'rgba(255,255,255,0.28)'); // bright peak near center
        grad.addColorStop(0.51, 'rgba(255,255,255,0.18)');
        grad.addColorStop(0.75, 'rgba(255,255,255,0.06)');
        grad.addColorStop(1.0, 'rgba(255,255,255,0.00)');

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // soft glow pass (subtle)
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(spanLeft, lineWorldY);
        ctx.lineTo(spanRight, lineWorldY);
        ctx.stroke();

        // crisp core (1px) for sharp Geometry Dash feel
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(spanLeft, lineWorldY + 0.5); // slight subpixel shift for a crisper single-pixel line
        ctx.lineTo(spanRight, lineWorldY + 0.5);
        ctx.stroke();

        ctx.restore();
    })();

    // Draw particles
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        // background particles are rendered as small squares that match the background color
        if (p.bg) {
            ctx.fillStyle = p.color || gameBackgroundColor;
            const s = Math.max(1, p.size || 2);
            ctx.fillRect(p.x - s/2, p.y - s/2, s, s);
        } else if (p.flash) {
            // death flash
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
            grad.addColorStop(0, 'white');
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // default: circular particles for effects (orbs, death, etc.)
            ctx.fillStyle = p.color || 'white';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size || 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    // Draw level objects
    drawLevelObjects(camera.x, currentLevel);

    // --- DRAW OTHER PLAYERS (MULTIPLAYER) ---
    if (MODS.multiplayer) {
        (function drawPeers() {
            if (!currentUser) return;
            
            // Determine current level ID for presence filtering
            let myLevelId = "none";
            if (isPlayTesting) myLevelId = "playtest_" + currentUser.username;
            else if (selectedLevelIndex === -2 && selectedOnlineLevel) myLevelId = "online_" + selectedOnlineLevel.id;
            else if (selectedLevelIndex >= 0) myLevelId = "main_" + selectedLevelIndex;

            for (const peerId in room.peers) {
                if (peerId === room.clientId) continue; // Skip self
                const pData = room.presence[peerId];
                if (!pData || pData.levelId !== myLevelId) continue;

                ctx.save();
                // Draw ghost-like player for others
                ctx.globalAlpha = 0.55;
                const px = pData.x || 0;
                const py = pData.y || 0;
                const pw = pData.w || (TILE_SIZE - 4);
                const ph = pData.h || (TILE_SIZE - 4);
                
                ctx.translate(px + pw/2, py + ph/2);
                const flip = (pData.mode === 'ship' || pData.mode === 'ufo') ? !!pData.gravityInverted : false;
                const angle = (pData.mode === 'ship' && !!pData.gravityInverted) ? -(pData.angle || 0) : (pData.angle || 0);
                ctx.rotate(angle);

                // determine specific skin for mode
                let sId = pData.skinId || 0;
                if (pData.mode === 'ship') sId = pData.shipSkin || 0;
                else if (pData.mode === 'ball') sId = pData.ballSkin || 0;
                else if (pData.mode === 'ufo') sId = pData.ufoSkin || 0;
                else if (pData.mode === 'wave') sId = pData.waveSkin || 0;
                else if (pData.mode === 'swing') sId = pData.swingSkin || 0;

                drawPlayerSkin(ctx, 0, 0, pw, sId, pData.color || '#fff', 0, pData.mode || 'cube', flip);
                
                ctx.restore();

                // Draw username above peer
                ctx.save();
                ctx.fillStyle = "rgba(255,255,255,0.7)";
                ctx.font = "bold 10px Segoe UI";
                ctx.textAlign = "center";
                ctx.fillText(room.peers[peerId].username, px + pw/2, py - 10);
                ctx.restore();
            }
        })();
    }

    // Draw a large goal/finish line at (furthest object right + 4 tiles)
    (function drawGoalLine() {
        if (!currentLevel || currentLevel.length === 0) return;
        let maxX = -Infinity;
        for (const o of currentLevel) {
            if (typeof o.x === 'number') {
                const right = o.x + (o.w || TILE_SIZE);
                if (right > maxX) maxX = right;
            }
        }
        if (maxX === -Infinity) return;
        const threshold = maxX + (TILE_SIZE * 4);

        // Draw wide translucent background stripe so it reads at a glance
        ctx.save();
        ctx.strokeStyle = 'rgba(0,255,255,0.9)';
        ctx.fillStyle = 'rgba(0,255,255,0.06)';
        ctx.lineWidth = 6;
        // vertical stripe
        ctx.fillRect(threshold - 6, camera.y - 2000, 12, canvas.height / renderScale + 4000);
        // central strong line
        ctx.beginPath();
        ctx.moveTo(threshold, camera.y - 2000);
        ctx.lineTo(threshold, camera.y + canvas.height / renderScale + 2000);
        ctx.stroke();

        // dashed accent lines either side
        ctx.setLineDash([12, 8]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(0,255,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(threshold + 30, camera.y - 2000);
        ctx.lineTo(threshold + 30, camera.y + canvas.height / renderScale + 2000);
        ctx.moveTo(threshold - 30, camera.y - 2000);
        ctx.lineTo(threshold - 30, camera.y + canvas.height / renderScale + 2000);
        ctx.stroke();
        ctx.setLineDash([]);

        // Label "GOAL" large and readable in world space near top of screen
        ctx.fillStyle = 'rgba(0,255,255,0.95)';
        ctx.font = 'bold 28px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillText('GOAL', threshold, camera.y + 40);

        ctx.restore();
    })();

    // Draw player trails: cube/others use player.trail (with fade fadeAlpha), wave uses distinct player.waveTrail for its own look
    // Cube/other trail
    if (player.trail && player.trail.length > 1) {
        ctx.save();
        ctx.lineWidth = 4;
        for (let i = 1; i < player.trail.length; i++) {
            const p0 = player.trail[i - 1];
            const p1 = player.trail[i];
            const t = i / player.trail.length;
            const alpha = 0.12 * t * (player.trailAlpha || 1);
            ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        ctx.restore();
    }

    // Wave-specific trail: thicker, smoother, cyan-tinted spline-like rendering for distinct appearance
    if (player.mode === 'wave' && player.waveTrail && player.waveTrail.length > 1) {
        // Draw as a single solid white polyline (no glow, no pulsing, fully opaque)
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(4, Math.round(player.w * 0.18)); // reasonable thickness relative to player
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        // start at the oldest point
        ctx.moveTo(player.waveTrail[0].x, player.waveTrail[0].y);
        for (let i = 1; i < player.waveTrail.length; i++) {
            const pt = player.waveTrail[i];
            ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.restore();
    }

    // Draw player (may be hidden by end-effect beam or death)
    // Hide player during end-effect beam, when a win has been reached, or if currently dying
    if (!((endEffect.active && endEffect._hidePlayer) || playerHiddenOnWin || gameState === 'dying' || gameState === 'dead')) {
        ctx.save();
        ctx.translate(renderX + player.w/2, renderY + player.h/2);
        // Determine whether we should flip visuals vertically based on inverted gravity.
        // Per user request, textures only flip vertically in Ship and UFO gamemodes.
        const flipVisual = (player.mode === 'ship' || player.mode === 'ufo') ? !!player.gravityInverted : false;

        // Invert rotation sign when the ship is upside-down so it visually rotates correctly relative to the orientation.
        const appliedAngle = (player.mode === 'ship' && !!player.gravityInverted) ? -player.angle : player.angle;
        ctx.rotate(appliedAngle);

        // Choose the proper skin id based on current player mode so selected skins apply correctly.
        let skinIdToUse = playerSkin;
        if (player.mode === 'ship') skinIdToUse = playerShipSkin;
        else if (player.mode === 'ball') skinIdToUse = playerBallSkin;
        else if (player.mode === 'ufo') skinIdToUse = playerUfoSkin;
        else if (player.mode === 'wave') skinIdToUse = playerWaveSkin;
        else if (player.mode === 'swing') skinIdToUse = playerSwingSkin;

        // If ship mode, draw the ship first then render the cube icon on top so the cube appears visually above the ship.
        if (player.mode === 'ship') {
            // Use the preloaded CUBE_ICONS array (fall back gracefully if not available)
            const cubeImg = (Array.isArray(CUBE_ICONS) && CUBE_ICONS[playerSkin]) ? CUBE_ICONS[playerSkin] : null;
            const cubeSize = Math.round(player.w * 0.6); // slightly smaller than ship
            // Place the cube on the opposite vertical side when gravity is flipped:
            // normally the cube sits above the ship (-offset), when upside-down it should sit below (+offset).
            const offsetY = flipVisual ? Math.round(player.h * 0.35) : -Math.round(player.h * 0.35);

            // Draw the cube first (behind the ship). Tint the cube to match playerColor when an image is available.
            if (cubeImg && cubeImg.complete && cubeImg.naturalWidth > 0) {
                // create an offscreen canvas to tint the cube texture preserving highlights
                const drawSizeW = cubeSize;
                const drawSizeH = cubeSize;
                const off = document.createElement('canvas');
                off.width = drawSizeW;
                off.height = drawSizeH;
                const octx = off.getContext('2d');
                // draw original cube texture
                octx.drawImage(cubeImg, 0, 0, drawSizeW, drawSizeH);
                // multiply tint to preserve texture detail
                octx.globalCompositeOperation = 'multiply';
                octx.fillStyle = playerColor || '#ffffff';
                octx.fillRect(0, 0, drawSizeW, drawSizeH);
                // restore alpha mask from original image
                octx.globalCompositeOperation = 'destination-in';
                octx.drawImage(cubeImg, 0, 0, drawSizeW, drawSizeH);

                ctx.save();
                ctx.translate(0, offsetY);
                ctx.drawImage(off, -cubeSize / 2, -cubeSize / 2, cubeSize, cubeSize);
                ctx.restore();
            } else {
                // fallback square silhouette tinted like the ship
                ctx.save();
                ctx.translate(0, offsetY);
                ctx.fillStyle = playerColor || 'rgba(255,255,255,0.12)';
                ctx.fillRect(-cubeSize/2, -cubeSize/2, cubeSize, cubeSize);
                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                ctx.strokeRect(-cubeSize/2, -cubeSize/2, cubeSize, cubeSize);
                ctx.restore();
            }

            // Draw the ship on top (so the cube is behind)
            drawPlayerSkin(ctx, 0, 0, player.w, skinIdToUse, playerColor, 0, player.mode, flipVisual);
        } else if (player.mode === 'ufo') {
            // Render the UFO normally, then draw the player's cube skin on top of it so the cube icon appears where the UFO is.
            // Use the preloaded CUBE_ICONS for textures when available and tint to playerColor.
            drawPlayerSkin(ctx, 0, 0, player.w, skinIdToUse, playerColor, 0, player.mode, flipVisual);

            const cubeImg = (Array.isArray(CUBE_ICONS) && CUBE_ICONS[playerSkin]) ? CUBE_ICONS[playerSkin] : null;
            const cubeSize = Math.round(player.w * 0.6);
            // place cube centered on UFO; slight upward offset for normal gravity, downward when inverted
            const ufoOffsetY = player.gravityInverted ? Math.round(player.h * 0.18) : -Math.round(player.h * 0.18);

            if (cubeImg && cubeImg.complete && cubeImg.naturalWidth > 0) {
                const drawW = cubeSize, drawH = cubeSize;
                const off = document.createElement('canvas');
                off.width = drawW; off.height = drawH;
                const octx = off.getContext('2d');
                octx.drawImage(cubeImg, 0, 0, drawW, drawH);
                octx.globalCompositeOperation = 'multiply';
                octx.fillStyle = playerColor || '#ffffff';
                octx.fillRect(0, 0, drawW, drawH);
                octx.globalCompositeOperation = 'destination-in';
                octx.drawImage(cubeImg, 0, 0, drawW, drawH);

                ctx.save();
                ctx.translate(0, ufoOffsetY);
                ctx.drawImage(off, -cubeSize/2, -cubeSize/2, cubeSize, cubeSize);
                ctx.restore();
            } else {
                ctx.save();
                ctx.translate(0, ufoOffsetY);
                ctx.fillStyle = playerColor || 'rgba(255,255,255,0.12)';
                ctx.fillRect(-cubeSize/2, -cubeSize/2, cubeSize, cubeSize);
                ctx.strokeStyle = 'rgba(0,0,0,0.6)';
                ctx.strokeRect(-cubeSize/2, -cubeSize/2, cubeSize, cubeSize);
                ctx.restore();
            }
        } else {
            // Default drawing for all other modes; pass flip flag for ball/wave/etc.
            // Pass 0 for angle because the context is already rotated by appliedAngle in the drawGame wrapper.
            drawPlayerSkin(ctx, 0, 0, player.w, skinIdToUse, playerColor, 0, player.mode, flipVisual);
        }

        ctx.restore();
    } else {
        // When hidden by beam or win flag, create a subtle glowing silhouette where the player would be
        ctx.save();
        ctx.globalAlpha = 0.9;
        const glowX = player.x + player.w/2;
        const glowY = player.y + player.h/2;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.ellipse(glowX, glowY, player.w * 1.1, player.h * 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
    }

    ctx.restore(); // Restore from world translation

    // Progress Bar (remade entirely)
    let maxX = 0;
    for (const o of currentLevel) {
        const right = (o.x || 0) + (o.w || TILE_SIZE);
        if (right > maxX) maxX = right;
    }
    const endX = Math.max(1, maxX + (TILE_SIZE * 4));
    // Use player center for more accurate progress reading
    const progress = Math.max(0, Math.min(1, (renderX + player.w/2) / endX));
    drawGDProgressBar(ctx, vWidth, progress);

    // UI overlays (screen space)
    // Draw player hitboxes when debug hitbox overlay is enabled
    if (showHitboxes) {
        ctx.save();
        // convert world -> screen by translating by -camera
        ctx.translate(-camera.x, -camera.y);

        // full player body hitbox (shrunken for wave mode)
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.95)'; // green = full body
        ctx.lineWidth = 2;
        if (player.mode === 'wave') {
            // draw a much smaller green box centered on the player's visual center (1/8 size)
            const cx = player.x + player.w / 2;
            const cy = player.y + player.h / 2;
            const smallW = Math.max(1, player.w / 8);
            const smallH = Math.max(1, player.h / 8);
            ctx.strokeRect(cx - smallW / 2, cy - smallH / 2, smallW, smallH);
        } else {
            ctx.strokeRect(player.x, player.y, player.w, player.h);
        }

        // smaller collision "killbox" (uses existing helper)
        try {
            const kb = getKillbox();
            ctx.strokeStyle = 'rgba(255, 0, 0, 0.95)'; // red = killbox
            ctx.lineWidth = 2;
            ctx.strokeRect(kb.x, kb.y, kb.w, kb.h);
        } catch (e) {
            // if helper unavailable just skip
        }

        // show player center for reference
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(player.x + player.w/2 - 2, player.y + player.h/2 - 2, 4, 4);

        ctx.restore();
    }

    ctx.fillStyle = "white"; ctx.font = "bold 16px Segoe UI";
    ctx.shadowBlur = 4; ctx.shadowColor = "black";
    ctx.fillText(`${player.mode.toUpperCase()} | ATT: ${attempts}`, 10, 25);
    
    if (ORB_IMG && ORB_IMG.complete) {
        ctx.drawImage(ORB_IMG, 10, 35, 18, 18);
        ctx.fillText(playerStats.orbs, 32, 50);
    } else {
        ctx.fillText("🔵 " + playerStats.orbs, 10, 50);
    }
    ctx.shadowBlur = 0;

    // FPS display (top-right)
    ctx.textAlign = "right";
    ctx.fillStyle = "white";
    ctx.font = "bold 16px Segoe UI";
    // Endless score: show seconds survived for endless mode, otherwise show FPS as before
    if (endlessModeActive) {
        const seconds = Math.floor((Date.now() - (endlessStartTime || Date.now())) / 1000);
        ctx.fillStyle = "white";
        ctx.font = "bold 18px Segoe UI";
        ctx.textAlign = "right";
        ctx.fillText(`SCORE: ${seconds}s`, vWidth - 12, 25);
        ctx.textAlign = "start";
    } else {
        const fpsLabel = (targetFPS > 0) ? String(Math.round(currentFPS)) : "UNL";
        ctx.fillText(`FPS: ${fpsLabel}`, vWidth - 12, 25);
        ctx.textAlign = "start";
    }

    // Pause Button HUD
    const pb = HUD_BUTTONS.pause;
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(pb.x, pb.y, pb.w, pb.h);
    ctx.strokeStyle = "white"; ctx.lineWidth = 2;
    ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
    ctx.fillStyle = "white";
    ctx.fillRect(pb.x + 14, pb.y + 12, 6, 20);
    ctx.fillRect(pb.x + 24, pb.y + 12, 6, 20);

    // Draw mobile checkpoint HUD button when practice mode is available so players can tap to set checkpoints during play
    try {
        if (typeof UI !== 'undefined' && typeof UI.drawMobileCheckpoint === 'function' && HUD_BUTTONS.checkpoint) {
            UI.drawMobileCheckpoint(ctx, HUD_BUTTONS.checkpoint.x, HUD_BUTTONS.checkpoint.y, HUD_BUTTONS.checkpoint.w, HUD_BUTTONS.checkpoint.h, practiceModeEnabled);
        } else {
            // Fallback simple visual if UI helper missing
            if (HUD_BUTTONS.checkpoint) {
                ctx.fillStyle = practiceModeEnabled ? 'rgba(138,43,226,0.95)' : 'rgba(80,80,80,0.9)';
                ctx.fillRect(HUD_BUTTONS.checkpoint.x, HUD_BUTTONS.checkpoint.y, HUD_BUTTONS.checkpoint.w, HUD_BUTTONS.checkpoint.h);
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1;
                ctx.strokeRect(HUD_BUTTONS.checkpoint.x, HUD_BUTTONS.checkpoint.y, HUD_BUTTONS.checkpoint.w, HUD_BUTTONS.checkpoint.h);
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 14px Segoe UI';
                ctx.textAlign = 'center';
                ctx.fillText('CP', HUD_BUTTONS.checkpoint.x + HUD_BUTTONS.checkpoint.w/2, HUD_BUTTONS.checkpoint.y + HUD_BUTTONS.checkpoint.h/2 + 5);
            }
        }

    } catch (e) {
        // silent fail to avoid breaking HUD render
    }
}

/* Helper: rounded-rect drawing utility used for panel/button visuals */
function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
    if (typeof stroke === 'undefined') stroke = true;
    if (typeof radius === 'undefined') radius = 6;
    if (typeof radius === 'number') {
        radius = {tl: radius, tr: radius, br: radius, bl: radius};
    } else {
        const defaultRadius = {tl: 0, tr: 0, br: 0, bl: 0};
        for (const side in defaultRadius) radius[side] = radius[side] || defaultRadius[side];
    }
    ctx.beginPath();
    ctx.moveTo(x + radius.tl, y);
    ctx.lineTo(x + width - radius.tr, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
    ctx.lineTo(x + width, y + height - radius.br);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
    ctx.lineTo(x + radius.bl, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
    ctx.lineTo(x, y + radius.tl);
    ctx.quadraticCurveTo(x, y, x + radius.tl, y);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
}

/* Robust helper to delete a main level by index:
   - attempts deletion by stored DB id
   - falls back to find-by-name + owner lookup
   - always removes local MAIN_LEVEL_NAMES & ALL_LEVELS entries and updates MAIN_LEVEL_DB_IDS
*/
async function forceDeleteMainLevelByIndex(idx) {
    try {
        if (typeof idx !== 'number' || idx < 0 || idx >= MAIN_LEVEL_NAMES.length) {
            editorMessage = "Invalid main level index";
            editorMessageTimer = 90;
            return false;
        }

        // Load db id mapping (try window var then localStorage)
        let dbIds = (typeof MAIN_LEVEL_DB_IDS !== 'undefined' && Array.isArray(MAIN_LEVEL_DB_IDS)) ? MAIN_LEVEL_DB_IDS.slice() : null;
        if (!Array.isArray(dbIds)) {
            try { dbIds = JSON.parse(localStorage.getItem('gd_main_db_ids_v1') || '[]') || []; } catch (e) { dbIds = []; }
        }

        let dbId = dbIds[idx] || null;

        // If there's no db id, attempt to find a matching DB record by name and owner (prefer current user)
        if (!dbId) {
            try {
                const mains = room.collection('gd_main_levels_v1').getList() || [];
                const nameToMatch = MAIN_LEVEL_NAMES[idx] || null;
                const owner = (currentUser && currentUser.username) ? currentUser.username : null;
                if (nameToMatch) {
                    // prefer records by the same owner first
                    let match = null;
                    if (owner) {
                        match = mains.find(r => r && r.name === nameToMatch && (r.username === owner || r.username === GAME_CREATOR));
                    }
                    if (!match) match = mains.find(r => r && r.name === nameToMatch);
                    if (match && match.id) dbId = match.id;
                }
            } catch (e) {
                console.warn("Lookup fallback failed", e);
            }
        }

        // Attempt DB delete if we have an id
        if (dbId) {
            try {
                await room.collection('gd_main_levels_v1').delete(dbId);
                editorMessage = "Main level deleted from server";
                editorMessageTimer = 90;
            } catch (e) {
                console.warn("Failed to delete main level DB record:", e);
                editorMessage = "Deleted locally (DB delete failed)";
                editorMessageTimer = 90;
            }
        } else {
            editorMessage = "Main level removed locally";
            editorMessageTimer = 90;
        }

        // Remove local arrays and persist db id mapping (keep arrays consistent)
        MAIN_LEVEL_NAMES.splice(idx, 1);
        ALL_LEVELS.splice(idx, 1);

        if (!Array.isArray(window.MAIN_LEVEL_DB_IDS)) window.MAIN_LEVEL_DB_IDS = dbIds || [];
        if (Array.isArray(window.MAIN_LEVEL_DB_IDS)) {
            window.MAIN_LEVEL_DB_IDS.splice(idx, 1);
            try { localStorage.setItem('gd_main_db_ids_v1', JSON.stringify(window.MAIN_LEVEL_DB_IDS)); } catch (e) {}
        } else {
            try {
                dbIds.splice(idx, 1);
                localStorage.setItem('gd_main_db_ids_v1', JSON.stringify(dbIds));
            } catch (e) {}
        }

        // Clear best-progress keys nearby to avoid misalignment
        for (let k = 0; k < 16; k++) { try { localStorage.removeItem('gd_main_best_progress_' + k); } catch (e) {} }
        selectedLevelIndex = 0;
        startTransition('level_select');
        return true;
    } catch (err) {
        console.error("Failed to remove main level robustly:", err);
        editorMessage = "Remove failed";
        editorMessageTimer = 90;
        return false;
    }
}

/* DAILY MODE UI & helper: owner can set today's level; everyone can view/play it. */
function drawDaily() {
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    drawBackground(menuScrollX, 0, true);

    const w = Math.min(720, vWidth - 80);
    const h = Math.min(480, vHeight - 120);
    const x = (vWidth - w) / 2;
    const y = (vHeight - h) / 2;

    ctx.save();
    ctx.fillStyle = "rgba(8,8,8,0.96)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#FFD700"; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "#fff"; ctx.font = "bold 32px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("DAILY LEVEL", x + w/2, y + 50);

    // display today's level info if present
    ctx.font = "16px Segoe UI";
    ctx.textAlign = "left";
    const infoX = x + 32;
    let lineY = y + 100;
    if (gdDailyLevel) {
        ctx.fillStyle = "#fff";
        ctx.fillText("Today's Level:", infoX, lineY);
        lineY += 28;
        ctx.fillStyle = "#ccc";
        ctx.fillText(`Name: ${gdDailyLevel.name || 'Untitled'}`, infoX, lineY);
        lineY += 22;
        ctx.fillText(`By: ${gdDailyLevel.username || 'unknown'}`, infoX, lineY);
        lineY += 22;
        ctx.fillText(`ID: ${gdDailyLevel.level_id || ''}`, infoX, lineY);

        // Play button
        const playW = 160, playH = 48;
        const playX = x + (w - playW) / 2;
        const playY = y + h - 120;
        ctx.fillStyle = "#00FF00"; roundRect(ctx, playX, playY, playW, playH, 10, true, true);
        ctx.fillStyle = "#000"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("PLAY TODAY", playX + playW/2, playY + playH/2 + 6);

        // store hit area for input
        ctx._dailyPlayBtn = { x: playX, y: playY, w: playW, h: playH };
    } else {
        ctx.fillStyle = "#aaa";
        ctx.fillText("No daily level set yet.", infoX, lineY);
        lineY += 28;
        ctx.fillText("Check back later or ask an owner to set one.", infoX, lineY);
    }

    // Owner-only "Set Daily Level" button
    const canSetDaily = currentUser && (currentUser.username === GAME_CREATOR || (currentUser.username === OWNER_CANDIDATE && ownerAgreed));
    if (canSetDaily) {
        const btnW = 200, btnH = 44;
        const btnX = x + w - btnW - 28;
        const btnY = y + 28;
        ctx.fillStyle = "#FFA500";
        roundRect(ctx, btnX, btnY, btnW, btnH, 8, true, true);
        ctx.fillStyle = "#000"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center";
        ctx.fillText("SET TODAY'S LEVEL (OWNER)", btnX + btnW/2, btnY + btnH/2 + 5);
        ctx._dailySetBtn = { x: btnX, y: btnY, w: btnW, h: btnH };
    } else {
        ctx._dailySetBtn = null;
    }

    // Back button
    const backX = x + 16, backY = y + 16, backW = 80, backH = 36;
    ctx.fillStyle = "#444"; ctx.fillRect(backX, backY, backW, backH); ctx.strokeStyle = "#fff"; ctx.strokeRect(backX, backY, backW, backH);
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center"; ctx.fillText("BACK", backX + backW/2, backY + 24);
    ctx._dailyBack = { x: backX, y: backY, w: backW, h: backH };

    ctx.restore();
}

parseMainLevel();
initCustomLevel();
loadAppearance(); // restore previously saved skins & color
// Restore runtime settings (FPS, click-between-frames, auto-restart, mods) from localStorage on startup
loadSettings();

// Ensure music modal renders above everything else: call the top overlay after the main draw step.
// We call drawMusicModal() here if open so it always shows above menus and UI.
const _origDraw = draw;
draw = function(interpolationAlpha) {
    // call original draw
    _origDraw(interpolationAlpha);
    // draw music modal on top with proper device scaling
    if (isMusicModalOpen) {
        ctx.save();
        ctx.scale(1,1); // canvas is already at device pixels; drawMusicModal uses world-space scaled by renderScale inside
        ctx.scale(renderScale, renderScale);
        drawMusicModal();
        ctx.restore();
    }
    // Owner agreement modal must render above everything when present
    if (ownerAgreementModal) {
        ctx.save();
        ctx.scale(renderScale, renderScale);
        // Simple centered modal: Agree / Decline buttons will be handled by handleInput
        function drawOwnerAgreementModal() {
            const vWidth = canvas.width / renderScale;
            const vHeight = canvas.height / renderScale;
            const w = 520, h = 220, x = (vWidth - w) / 2, y = (vHeight - h) / 2;
            ctx.fillStyle = "rgba(0,0,0,0.92)"; ctx.fillRect(0,0,vWidth,vHeight);
            ctx.strokeStyle = "#FFD700"; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
            ctx.fillStyle = "#fff"; ctx.font = "bold 22px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("OWNER PRIVILEGES AGREEMENT", vWidth/2, y + 36);
            ctx.fillStyle = "#ccc"; ctx.font = "14px Segoe UI"; ctx.textAlign = "left";
            const pad = 20;
            const txtX = x + pad;
            let ty = y + 70;
            const lines = [
                "By accepting you enable elevated owner/moderator features:",
                "- Rate any level and set difficulty & stars",
                "- All icons/skins unlocked for your account",
                "- Ability to modify your local stats",
                "- Ability to promote other users to moderators",
                "These actions are persisted and can be used responsibly."
            ];
            ctx.fillStyle = "#ddd";
            for (const L of lines) { ctx.fillText(L, txtX, ty); ty += 22; }
            // Draw buttons
            const btnW = 120, btnH = 40;
            const agreeX = vWidth/2 - btnW - 16, declineX = vWidth/2 + 16;
            const btnY = y + h - 62;
            // Agree
            ctx.fillStyle = "#2E8B57"; ctx.fillRect(agreeX, btnY, btnW, btnH);
            ctx.strokeStyle = "#fff"; ctx.strokeRect(agreeX, btnY, btnW, btnH);
            ctx.fillStyle = "#fff"; ctx.font = "bold 16px Segoe UI"; ctx.textAlign = "center";
            ctx.fillText("AGREE", agreeX + btnW/2, btnY + 26);
            // Decline
            ctx.fillStyle = "#B22222"; ctx.fillRect(declineX, btnY, btnW, btnH);
            ctx.strokeStyle = "#fff"; ctx.strokeRect(declineX, btnY, btnW, btnH);
            ctx.fillStyle = "#fff"; ctx.fillText("DECLINE", declineX + btnW/2, btnY + 26);
            // Save click areas for handleInput to reference
            ctx._ownerModalAreas = { agree: { x: agreeX, y: btnY, w: btnW, h: btnH }, decline: { x: declineX, y: btnY, w: btnW, h: btnH } };
        }
        drawOwnerAgreementModal();
        ctx.restore();
    }
};

/*
  Fallback: ensure clicking the Practice Mode button reliably toggles practiceModeEnabled
  even if the normal input route is accidentally skipped. This uses the same coordinate
  math and helper (checkRectClick) so it behaves identically to the existing UI.
*/
window.addEventListener('pointerup', (ev) => {
    try {
        const rect = canvas.getBoundingClientRect();
        const clientX = (ev.changedTouches && ev.changedTouches[0]) ? ev.changedTouches[0].clientX : (ev.clientX || 0);
        const clientY = (ev.changedTouches && ev.changedTouches[0]) ? ev.changedTouches[0].clientY : (ev.clientY || 0);
        const mx = (clientX - rect.left) / renderScale;
        const my = (clientY - rect.top) / renderScale;

        // If paused: existing behavior toggles Practice Mode when clicking the Practice button
        if (gameState === 'paused') {
            const practiceBtn = PAUSE_BUTTONS.practice;
            if (practiceBtn && checkRectClick(mx, my, practiceBtn.x, practiceBtn.y, practiceBtn.w, practiceBtn.h)) {
                ev.preventDefault(); ev.stopPropagation();
                const was = practiceModeEnabled;
                practiceModeEnabled = !practiceModeEnabled;
                if (!practiceModeEnabled && was) {
                    editorMessage = "Practice Mode disabled (will persist until level re-open)";
                    editorMessageTimer = 90;
                } else if (practiceModeEnabled) {
                    editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                    editorMessageTimer = 90;
                    practiceCheckpoint = null;
                    lastCheckpointAt = 0;
                }
                return;
            }
        }

        // Additionally: when playing, allow clicking the HUD checkpoint button (mouse/pointer) to place a practice checkpoint
        if (gameState === 'playing') {
            if (practiceModeEnabled && HUD_BUTTONS.checkpoint && checkRectClick(mx, my, HUD_BUTTONS.checkpoint.x, HUD_BUTTONS.checkpoint.y, HUD_BUTTONS.checkpoint.w, HUD_BUTTONS.checkpoint.h)) {
                ev.preventDefault(); ev.stopPropagation();
                placePracticeCheckpoint();
                return;
            }
            // allow the pause-menu practice toggle via mouse/pointer even if user clicked where the pause modal would show
            const practiceBtn = PAUSE_BUTTONS.practice;
            if (practiceBtn && checkRectClick(mx, my, practiceBtn.x, practiceBtn.y, practiceBtn.w, practiceBtn.h)) {
                ev.preventDefault(); ev.stopPropagation();
                const was = practiceModeEnabled;
                practiceModeEnabled = !practiceModeEnabled;
                if (!practiceModeEnabled && was) {
                    editorMessage = "Practice Mode disabled (will persist until level re-open)";
                    editorMessageTimer = 90;
                } else if (practiceModeEnabled) {
                    editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                    editorMessageTimer = 90;
                    practiceCheckpoint = null;
                    lastCheckpointAt = 0;
                }
                return;
            }
        }

    } catch (e) {
        // silent - resilient fallback
    }
}, { passive: false });

// Extra mouse/click fallback: ensure desktop mouse clicks also toggle practice mode and place checkpoints.
// This handles plain mouse clicks (and pointer events) for non-touch devices where touch-derived logic may be skipped.
window.addEventListener('click', (ev) => {
    try {
        // ignore if a recent real touch happened (prevents duplicate synthesized events)
        if ((Date.now() - lastTouchTime) < 700) return;

        const rect = canvas.getBoundingClientRect();
        const clientX = typeof ev.clientX === 'number' ? ev.clientX : (rect.left || 0);
        const clientY = typeof ev.clientY === 'number' ? ev.clientY : (rect.top || 0);
        const mx = (clientX - rect.left) / renderScale;
        const my = (clientY - rect.top) / renderScale;

        // If playing: allow clicking HUD checkpoint button to place checkpoint
        if (gameState === 'playing') {
            if (practiceModeEnabled && HUD_BUTTONS.checkpoint && checkRectClick(mx, my, HUD_BUTTONS.checkpoint.x, HUD_BUTTONS.checkpoint.y, HUD_BUTTONS.checkpoint.w, HUD_BUTTONS.checkpoint.h)) {
                placePracticeCheckpoint();
                ev.preventDefault();
                return;
            }

            // Also allow clicking the (on-screen) pause-practice button area to toggle practice while playing.
            // This mirrors the same behavior available on touch devices.
            try {
                if (PAUSE_BUTTONS && PAUSE_BUTTONS.practice && checkRectClick(mx, my, PAUSE_BUTTONS.practice.x, PAUSE_BUTTONS.practice.y, PAUSE_BUTTONS.practice.w, PAUSE_BUTTONS.practice.h)) {
                    const was = practiceModeEnabled;
                    practiceModeEnabled = !practiceModeEnabled;
                    if (!practiceModeEnabled && was) {
                        editorMessage = "Practice Mode disabled (will persist until level re-open)";
                        editorMessageTimer = 90;
                    } else if (practiceModeEnabled) {
                        editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                        editorMessageTimer = 90;
                        practiceCheckpoint = null;
                        lastCheckpointAt = 0;
                    }
                    ev.preventDefault();
                    return;
                }
            } catch (e) {
                // ignore and continue
            }
        }

        // If paused: clicking the pause menu's practice button should also toggle practice mode
        if (gameState === 'paused') {
            const practiceBtn = PAUSE_BUTTONS.practice;
            if (practiceBtn && checkRectClick(mx, my, practiceBtn.x, practiceBtn.y, practiceBtn.w, practiceBtn.h)) {
                const was = practiceModeEnabled;
                practiceModeEnabled = !practiceModeEnabled;
                if (!practiceModeEnabled && was) {
                    editorMessage = "Practice Mode disabled (will persist until level re-open)";
                    editorMessageTimer = 90;
                } else if (practiceModeEnabled) {
                    editorMessage = "Practice Mode enabled: press Z to place checkpoint";
                    editorMessageTimer = 90;
                    practiceCheckpoint = null;
                    lastCheckpointAt = 0;
                }
                ev.preventDefault();
                return;
            }
        }

        // Additional: handle Endless Mode start & back buttons
        if (gameState === 'endless_mode') {
            // Play (Start) button - endless mode has been disabled so show a message instead of starting a run
            if (ctx && ctx._endlessPlayBtn && checkRectClick(mx, my, ctx._endlessPlayBtn.x, ctx._endlessPlayBtn.y, ctx._endlessPlayBtn.w, ctx._endlessPlayBtn.h)) {
                editorMessage = "Endless mode is disabled.";
                editorMessageTimer = 120;
                ev.preventDefault();
                return;
            }
            // Back button
            if (ctx && ctx._endlessBackBtn && checkRectClick(mx, my, ctx._endlessBackBtn.x, ctx._endlessBackBtn.y, ctx._endlessBackBtn.w, ctx._endlessBackBtn.h)) {
                startTransition('menu');
                ev.preventDefault(); return;
            }
        }
    } catch (e) {
        // fail silently to avoid breaking clicks
    }
}, { passive: false });

// New: allow right-click on the canvas to quickly set/clear group id for objects while using the Select tool.
// This helps when the toolbar panel button is inaccessible or to speed up grouping edits.
window.addEventListener('contextmenu', (ev) => {
    try {
        // only operate when in editor and Select tool active
        if (gameState !== 'editor' || editorTool !== 99) return;

        ev.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const clientX = (ev.clientX !== undefined) ? ev.clientX : (rect.left || 0);
        const clientY = (ev.clientY !== undefined) ? ev.clientY : (rect.top || 0);
        const mx = (clientX - rect.left) / renderScale;
        const my = (clientY - rect.top) / renderScale;

        // convert to world coords respecting editorZoom & camera
        const worldMx = (mx / editorZoom) + editorCamera.x;
        const worldMy = (my / editorZoom) + editorCamera.y;

        // find top-most object under cursor
        let clickedObj = null;
        for (let i = customLevel.length - 1; i >= 0; i--) {
            const o = customLevel[i];
            if (!o) continue;
            if (worldMx >= o.x && worldMx <= o.x + (o.w || TILE_SIZE) && worldMy >= o.y && worldMy <= o.y + (o.h || TILE_SIZE)) { clickedObj = o; break; }
        }

        // If there is a selected object group (selectedObjects) and one object under cursor exists, ensure it's selected
        if (clickedObj && !selectedObjects.includes(clickedObj)) {
            selectedObjects = [clickedObj];
        }

        // If nothing selected, nothing to edit
        if (!selectedObjects || selectedObjects.length === 0) {
            editorMessage = "Select an object first to assign group";
            editorMessageTimer = 60;
            return;
        }

        // Prompt for group id (allow blank to clear)
        let input = prompt("Set Group ID for selected object(s) (integer, blank to clear):", "");
        if (input === null) return; // cancelled

        const trimmed = String(input).trim();
        let gid = null;
        if (trimmed.length > 0) {
            const parsed = parseInt(trimmed, 10);
            if (isNaN(parsed)) {
                editorMessage = "Invalid group id";
                editorMessageTimer = 60;
                return;
            } else gid = parsed;
        }

        // Apply to all selected objects
        selectedObjects.forEach(o => {
            if (gid === null) delete o.groupId;
            else o.groupId = gid;
        });

        editorMessage = (gid === null) ? "Group cleared" : ("Group set: " + gid);
        editorMessageTimer = 60;
    } catch (e) {
        // safe fallback - do not break contextmenu behaviour elsewhere
        console.warn("Right-click group assign failed", e);
    }
}, { passive: false });

function drawEndless() {
    // Endless Mode UI: Play button + seconds-survived leaderboard
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    drawBackground(menuScrollX, 0, true);

    const w = Math.min(760, vWidth - 80);
    const h = Math.min(520, vHeight - 120);
    const x = (vWidth - w) / 2;
    const y = (vHeight - h) / 2;

    ctx.save();
    ctx.fillStyle = "rgba(10,10,10,0.96)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#FFD700"; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "#fff"; ctx.font = "bold 32px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("ENDLESS MODE", x + w/2, y + 56);

    ctx.fillStyle = "#ccc"; ctx.font = "14px Segoe UI";
    ctx.fillText("Survive as long as you can — every second alive = 1 point.", x + w/2, y + 92);
    ctx.fillText("When you die your seconds survived will be recorded to the global leaderboard.", x + w/2, y + 112);

    // Start (Play) Button - centered inside panel
    const playW = 160, playH = 56;
    const playX = x + (w - playW) / 2;
    const playY = y + 140;
    ctx.fillStyle = "#FFD700";
    roundRect(ctx, playX, playY, playW, playH, 10, true, true);
    ctx.strokeStyle = "#222"; ctx.lineWidth = 2; roundRect(ctx, playX, playY, playW, playH, 10, false, true);
    ctx.fillStyle = "#000"; ctx.font = "bold 20px Segoe UI"; ctx.textAlign = "center";
    ctx.fillText("START ENDLESS", playX + playW / 2, playY + playH / 2 + 6);

    // Expose hit area for input handling
    ctx._endlessPlayBtn = { x: playX, y: playY, w: playW, h: playH };

    // Leaderboard: show top 8 seconds (global)
    ctx.fillStyle = "#fff"; ctx.font = "bold 18px Segoe UI"; ctx.textAlign = "left";
    ctx.fillText("GLOBAL: Seconds Survived", x + 32, playY + playH + 58);

    const lbX = x + 32;
    const lbY = playY + playH + 72;
    const rowH = 30;
    const top = Math.min(8, (gdEndlessScores || []).length);
    ctx.font = "14px Segoe UI";
    if (!gdEndlessScores || gdEndlessScores.length === 0) {
        ctx.fillStyle = "#aaa";
        ctx.fillText("No scores yet — be the first!", lbX, lbY + 20);
    } else {
        for (let i = 0; i < top; i++) {
            const s = gdEndlessScores[i];
            const yRow = lbY + i * rowH;
            ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "transparent";
            ctx.fillRect(lbX - 8, yRow - 16, w - 64, rowH - 6);
            ctx.fillStyle = "#fff";
            ctx.fillText(`${i + 1}. ${s.username || s.username} — ${Math.round(s.seconds || 0)}s`, lbX, yRow + 6);
        }
    }

    // Back button
    const backX = x + 16, backY = y + 16, backW = 80, backH = 36;
    ctx.fillStyle = "#444"; ctx.fillRect(backX, backY, backW, backH); ctx.strokeStyle = "#fff"; ctx.strokeRect(backX, backY, backW, backH);
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px Segoe UI"; ctx.textAlign = "center"; ctx.fillText("BACK", backX + backW/2, backY + 24);

    // Save back button area for existing input handling
    ctx._endlessBackBtn = { x: backX, y: backY, w: backW, h: backH };

    ctx.restore();
}

function drawGDDP() {
    // Simple GDDP / Rank Packs view (minimal but functional) with scrolling support
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;
    ctx.save();

    // Background
    drawBackground(menuScrollX, 0, true);

    // Panel
    const w = Math.min(760, vWidth - 80);
    const h = Math.min(520, vHeight - 120);
    const x = (vWidth - w) / 2;
    const y = (vHeight - h) / 2;
    ctx.fillStyle = "rgba(8,8,8,0.95)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#FFA500";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    // Title
    ctx.fillStyle = "white";
    ctx.font = "bold 28px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("GDDP - RANK PACKS", x + w / 2, y + 42);

    // Back button top-left (consistent with other screens)
    const backX = 20, backY = 20, backW = 80, backH = 40;
    ctx.fillStyle = "#444";
    ctx.fillRect(backX, backY, backW, backH);
    ctx.strokeStyle = "#fff";
    ctx.strokeRect(backX, backY, backW, backH);
    ctx.fillStyle = "white";
    ctx.font = "bold 16px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("BACK", backX + backW / 2, backY + 26);

    // Content list area
    const listX = x + 24;
    const listY = y + 84;
    const listW = w - 48;
    const listH = h - 120;
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(listX, listY, listW, listH);

    ctx.font = "bold 16px Segoe UI";
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";

    const packs = gdRankPacks || [];
    const rowH = 56;
    const gap = 8;

    if (packs.length === 0) {
        ctx.fillStyle = "#aaa";
        ctx.font = "14px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText("No Rank Packs published yet.", x + w / 2, listY + 40);
    } else {
        const rowH = 56;
        const gap = 8;
        // clamp scroll bounds
        const contentH = Math.max(0, packs.length * (rowH + gap));
        const maxScroll = Math.max(0, contentH - listH);
        if (gdPacksScroll < 0) gdPacksScroll = 0;
        if (gdPacksScroll > maxScroll) gdPacksScroll = maxScroll;

        for (let i = 0; i < packs.length; i++) {
            const p = packs[i];
            // subtract scroll so drawn rows align with input hit tests
            const ry = listY + i * (rowH + gap) - gdPacksScroll;
            // skip rows outside visible clip
            if (ry + rowH < listY || ry > listY + listH) continue;
            ctx.fillStyle = "rgba(0,0,0,0.45)";
            ctx.fillRect(listX, ry, listW, rowH);
            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            ctx.strokeRect(listX, ry, listW, rowH);

            ctx.fillStyle = "#fff";
            ctx.font = "bold 15px Segoe UI";
            ctx.fillText(p.name || ("Pack " + (i+1)), listX + 12, ry + 20);

            const owner = p.owner_username || 'unknown';
            ctx.font = "13px Segoe UI";
            ctx.fillStyle = "#bbb";
            ctx.fillText("By: " + owner, listX + 12, ry + 38);

            const need = Number(p.required_demons_to_unlock_next) || 0;
            const progressText = `Need: ${need} Demons to rank up`;
            ctx.fillStyle = "#FFD700";
            ctx.textAlign = "right";
            ctx.fillText(progressText, listX + listW - 12, ry + 28);

            // Levels count / unlock indicator
            const totalLevels = Array.isArray(p.level_ids) ? p.level_ids.length : 0;
            ctx.fillStyle = "#00FFFF";
            ctx.font = "bold 13px Segoe UI";
            ctx.textAlign = "right";
            ctx.fillText(`${totalLevels} levels`, listX + listW - 12, ry + 46);
            ctx.textAlign = "left";
        }
    }

    // Small footer instructions
    ctx.fillStyle = "#aaa";
    ctx.font = "12px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("Only owners can create or edit packs; click a pack to view levels (not implemented in this stub)", x + w/2, y + h - 24);

    // Create Pack button (owner-only) — visual + stored hit area used by handleInput
    const createBtnW = 140, createBtnH = 40;
    const createBtnX = x + w - 160;
    const createBtnY = y + h - 72;
    // draw button
    ctx.fillStyle = "#FFA500";
    ctx.fillRect(createBtnX, createBtnY, createBtnW, createBtnH);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.strokeRect(createBtnX, createBtnY, createBtnW, createBtnH);
    ctx.fillStyle = "#000";
    ctx.font = "bold 14px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("CREATE PACK", createBtnX + createBtnW / 2, createBtnY + createBtnH / 2 + 6);

    // simple vertical scrollbar on right of list area
    (function drawScrollbar() {
        const sbX = listX + listW - 12;
        const sbY = listY;
        const sbW = 8;
        const sbH = listH;
        ctx.fillStyle = "rgba(255,255,255,0.04)";
        ctx.fillRect(sbX, sbY, sbW, sbH);

        const contentH = Math.max(1, packs.length * (rowH + gap));
        const handleH = Math.max(24, Math.round(sbH * Math.max(0.05, sbH / contentH)));
        const maxScrollLocal = Math.max(0, contentH - listH);
        const t = maxScrollLocal === 0 ? 0 : (gdPacksScroll / maxScrollLocal);
        const handleY = sbY + Math.round((sbH - handleH) * t);
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.fillRect(sbX, handleY, sbW, handleH);
    })();

    // expose hit area for input handler to detect clicks (matches computation in handleInput)
    ctx._gddpCreateBtn = { x: createBtnX, y: createBtnY, w: createBtnW, h: createBtnH };

    ctx.restore();
}

// New: draw Hall of Fame curated list UI (owner-curated entries)
function drawHallOfFame() {
    const vWidth = canvas.width / renderScale;
    const vHeight = canvas.height / renderScale;

    drawBackground(menuScrollX, 0, true);

    const w = Math.min(760, vWidth - 80);
    const h = Math.min(520, vHeight - 120);
    const x = (vWidth - w) / 2;
    const y = (vHeight - h) / 2;

    ctx.save();
    ctx.fillStyle = "rgba(8,8,8,0.96)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 32px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("HALL OF FAME", x + w / 2, y + 48);

    // Back button
    const backX = 20, backY = 20, backW = 80, backH = 40;
    ctx.fillStyle = "#444";
    ctx.fillRect(backX, backY, backW, backH);
    ctx.strokeStyle = "#fff";
    ctx.strokeRect(backX, backY, backW, backH);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("BACK", backX + backW / 2, backY + 26);

    // Optional Owner "Add Level" button (top-right of list area)
    const addW = 160, addH = 40;
    const addX = x + w - addW - 28;
    const addY = y + 40;
    // Render as active only for owner; greyed otherwise
    const ownerCan = (currentUser && canOpenMods());
    ctx.fillStyle = ownerCan ? "#FFA500" : "#333";
    roundRect(ctx, addX, addY, addW, addH, 8, true, true);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
    roundRect(ctx, addX, addY, addW, addH, 8, false, true);
    ctx.fillStyle = ownerCan ? "#000" : "#aaa";
    ctx.font = "bold 14px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(ownerCan ? "ADD LEVEL (OWNER)" : "OWNER ONLY", addX + addW/2, addY + addH/2 + 5);
    // expose area for input handling
    ctx._hallAddBtn = { x: addX, y: addY, w: addW, h: addH };

    // List area
    const listX = x + 24;
    const listY = y + 96;
    const listW = w - 48;
    const listH = h - 150;
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(listX, listY, listW, listH);

    ctx.font = "bold 16px Segoe UI";
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";

    if (!Array.isArray(hallOfFameRecords) || hallOfFameRecords.length === 0) {
        ctx.fillStyle = "#aaa";
        ctx.font = "14px Segoe UI";
        ctx.textAlign = "center";
        ctx.fillText("No Hall of Fame entries yet.", x + w / 2, listY + 40);
    } else {
        // reuse onlineLevelsScroll for vertical scrolling
        const itemH = 64;
        const contentH = hallOfFameRecords.length * itemH;
        const maxScroll = Math.max(0, contentH - listH);
        if (onlineLevelsScroll < 0) onlineLevelsScroll = 0;
        if (onlineLevelsScroll > maxScroll) onlineLevelsScroll = maxScroll;
        const baseY = listY - onlineLevelsScroll;

        // ensure hit area storage
        if (!ctx._hallAreas) ctx._hallAreas = [];

        for (let i = 0; i < hallOfFameRecords.length; i++) {
            const rec = hallOfFameRecords[i];
            const ry = baseY + i * itemH;
            if (ry + itemH < listY || ry > listY + listH) {
                ctx._hallAreas[i] = null;
                continue;
            }

            // card background
            ctx.fillStyle = "rgba(0,0,0,0.45)";
            ctx.fillRect(listX, ry, listW, itemH - 6);
            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            ctx.strokeRect(listX, ry, listW, itemH - 6);

            ctx.fillStyle = "#fff";
            ctx.font = "bold 15px Segoe UI";
            ctx.textAlign = "left";
            ctx.fillText((rec.name || "(no name)"), listX + 12, ry + 22);

            ctx.font = "13px Segoe UI";
            ctx.fillStyle = "#bbb";
            ctx.fillText("By: " + (rec.owner_username || "unknown"), listX + 12, ry + 44);

            // Play button
            const btnW = 80, btnH = 34;
            const btnX = listX + listW - 98, btnY = ry + ((itemH - 6) - btnH) / 2;
            ctx.fillStyle = "#00FF00";
            roundRect(ctx, btnX, btnY, btnW, btnH, 8, true, true);
            ctx.strokeStyle = "#fff";
            roundRect(ctx, btnX, btnY, btnW, btnH, 8, false, true);
            ctx.fillStyle = "#000";
            ctx.font = "bold 14px Segoe UI";
            ctx.textAlign = "center";
            ctx.fillText("PLAY", btnX + btnW / 2, btnY + btnH / 2 + 5);

            // store interactive area for input handling
            ctx._hallAreas[i] = { play: { x: btnX, y: btnY, w: btnW, h: btnH, rec } };
        }
    }

    ctx.restore();
}

/* --- GDDP scrolling: handle wheel/touch when viewing GDDP so long pack lists can be scrolled --- */
window.addEventListener('wheel', (e) => {
    try {
        if (gameState !== 'gddp') return;
        e.preventDefault();
        gdPacksScroll += e.deltaY;
        // compute content height
        const vWidth = canvas.width / renderScale;
        const vHeight = canvas.height / renderScale;
        const w = Math.min(760, vWidth - 80);
        const h = Math.min(520, vHeight - 120);
        const listH = h - 120;
        const rowH = 56;
        const gap = 8;
        const contentH = Math.max(0, (gdRankPacks || []).length * (rowH + gap));
        const maxScroll = Math.max(0, contentH - listH);
        if (gdPacksScroll < 0) gdPacksScroll = 0;
        if (gdPacksScroll > maxScroll) gdPacksScroll = maxScroll;
    } catch (err) { /* ignore */ }
}, { passive: false });

window.addEventListener('touchstart', (ev) => {
    try {
        if (gameState !== 'gddp') return;
        if (!ev.changedTouches || ev.changedTouches.length === 0) return;
        const clientY = ev.changedTouches[0].clientY;
        gdPacksTouchStartY = clientY;
        gdPacksScrollStart = gdPacksScroll;
    } catch (e) {}
}, { passive: false });

window.addEventListener('touchmove', (ev) => {
    try {
        if (gameState !== 'gddp') return;
        if (!ev.changedTouches || ev.changedTouches.length === 0 || gdPacksTouchStartY === null) return;
        ev.preventDefault();
        const clientY = ev.changedTouches[0].clientY;
        const delta = (gdPacksTouchStartY - clientY) / renderScale;
        gdPacksScroll = gdPacksScrollStart + delta;
        // clamp
        const vWidth = canvas.width / renderScale;
        const vHeight = canvas.height / renderScale;
        const w = Math.min(760, vWidth - 80);
        const h = Math.min(520, vHeight - 120);
        const listH = h - 120;
        const rowH = 56;
        const gap = 8;
        const contentH = Math.max(0, (gdRankPacks || []).length * (rowH + gap));
        const maxScroll = Math.max(0, contentH - listH);
        if (gdPacksScroll < 0) gdPacksScroll = 0;
        if (gdPacksScroll > maxScroll) gdPacksScroll = maxScroll;
    } catch (e) {}
}, { passive: false });

window.addEventListener('touchend', (ev) => {
    gdPacksTouchStartY = null;
    gdPacksScrollStart = 0;
});

/* Start main loop */
/* When an owner finishes dragging a menu button, commit the current MENU_BUTTONS positions
   to the shared room.roomState so the changes propagate to all clients. */
window.addEventListener('pointerup', function (ev) {
    try {
        // Always attempt to persist current button positions on pointer release if the client is owner.
        // This ensures button moves are saved even if drag flags were not set for some reason.
        if (!canOpenMods()) {
            // Clear local drag flags if permissions lost
            menuDragActive = false;
            menuDraggingButton = null;
            window._menuDragMode = false;
            return;
        }

        // Build a compact buttonPositions map for room state
        const buttonPositions = {};
        for (const k in MENU_BUTTONS) {
            if (!Object.prototype.hasOwnProperty.call(MENU_BUTTONS, k)) continue;
            const b = MENU_BUTTONS[k];
            if (!b || typeof b.x !== 'number' || typeof b.y !== 'number') continue;
            buttonPositions[k] = { x: Math.round(b.x), y: Math.round(b.y) };
        }

        // Update shared room state (fire-and-forget)
        try {
            if (typeof room !== 'undefined' && room && typeof room.updateRoomState === 'function') {
                room.updateRoomState({ buttonPositions });
                editorMessage = "Button positions saved (global)";
                editorMessageTimer = 80;
            }
        } catch (e) {
            console.warn("Failed to update room state with buttonPositions", e);
            editorMessage = "Save failed (network)";
            editorMessageTimer = 80;
        }

        // Clear local drag flags
        menuDragActive = false;
        menuDraggingButton = null;
        // Optionally disable global "click-to-drag" toggle when finished for safety
        if (window._menuDragMode) window._menuDragMode = false;
    } catch (e) {
        // ignore errors to avoid interfering with normal pointer flow
        try { menuDragActive = false; menuDraggingButton = null; window._menuDragMode = false; } catch (_){}
    }
}, { passive: false });

// Start the main game loop
gameLoop(0);