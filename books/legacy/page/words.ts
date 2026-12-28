// Every word the page adds to the game: buttons, menu, settings, help, names of places. Paul copy edits them here, in this one file.
// The game's own lines are not here. They come from src/words/ and are shown as they are.
// Style: curly quotes, … as one character, no em-dashes, British spelling. test/page-words.test.ts looks for slips.
export const W = {
  title: 'The Book of the Ancients', loading: 'Loading…', broken: 'The game could not start in this browser.',

  // ---- the title ----
  newGame: 'New game', goOn: 'Continue', savedGames: 'Saved games', settings: 'Settings', howToPlay: 'How to play', about: 'About', turnOver: 'Turn over', theme: 'Play the theme', themeOff: 'Stop the theme',
  whatName: 'What is your name?', nameLong: 'Sixteen letters at the most.', nameFirst: 'Type a name first.', nameLabel: 'Your name', begin: 'Begin', back: 'Back', freshSure: 'You have a game going on. It will be kept under “Previous game”.', goOnNote: (name: string, place: string) => `${name}, ${place}`,

  // ---- the opening's words, until the ones in src/words/story.ts are there (STAND-IN; the original's own, 116:5010 to 5340) ----
  opening: [
    'You are only a poor peasant on the world of Tarmalon, so it’s hardly surprising that you’ve never seen a dead man before. His crumpled figure lies forlornly by the side of the road.',
    'Fighting your fear, you kneel by the still-warm corpse. You see a look of panic on his face, a gold band around his wrist, and a large leather scroll clutched tightly to his chest.',
    'You’ve never been a thief, yet something compels you to reach for the leather scroll. Getting the armband off is trickier, but you manage to snap it around your own wrist. You scoop up two green coins lying nearby and hasten on your way.',
    'Before you’ve gone more than a few steps, your senses waver and shift. Rising from the mists, as though you’ve never been this way before, is a magnificient structure of polished stone. A shimmering archway beckons.',
  ],

  // ---- the first minutes: THE PAGE'S OWN, for Paul to copy edit. The original said nothing on the screen; its printed manual told the reader this much before he began ----
  /** In the words window at the very first square. `touch` is for whoever plays with a finger. */
  first: (touch: boolean, n: number, coin: string) => [`You carry ${['no', 'one', 'two', 'three', 'four'][n] ?? n}${coin ? ' ' + coin : ''} Coin${n === 1 ? '' : 's'}.`, touch ? 'The cases in the walls are displays. Face one and tap Xamine. The first is down the passage on your left.' : 'The cases in the walls are displays. Face one and press X to Xamine it. The first is down the passage on your left.', touch ? 'Drag on the picture to walk and turn.' : 'The arrow keys walk and turn.'],
  /** Each once in a game, the first time it helps. */
  hints: {
    case: (touch: boolean) => (touch ? 'This is a display. Tap Xamine to read it.' : 'This is a display. Press X to Xamine it.'),
    door: (touch: boolean) => (touch ? 'A door without a knob. Tap Use to use what you hold.' : 'A door without a knob. Press U to Use what you hold.'),
    way: (_touch: boolean) => 'A wall has opened where you first came in. Beyond it is a door to the outside.',
    knife: (touch: boolean) => (touch ? 'It is not in your hand yet. Tap Weapon to take it up.' : 'It is not in your hand yet. Press W for Weapon to take it up.'),
    onward: (_touch: boolean) => 'The passage goes on to the east. Somebody has something to tell you there.',
    outside: (touch: boolean) => (touch ? 'The open country. Walk onto a town to go in. Map shows what you have seen.' : 'The open country. Walk onto a town to go in. V shows the map.'),
    town: (touch: boolean) => (touch ? 'Whoever stands behind a counter will answer. Tap Speak.' : 'Whoever stands behind a counter will answer. Press S to Speak.'),
  },
  /** After something was changed. */
  nowHeld: (thing: string) => `In your hand: ${thing}.`, nowNothing: 'You hold nothing.', nowUsed: (thing: string) => `You fight with: ${thing}.`, nowBare: 'You fight with bare hands.', nowWorn: (thing: string) => `You wear: ${thing}.`, nowPlain: 'You wear no armor.', keep: 'Leave it as it is',
  /** The page's own, in the new look: time goes by without a key pressed; a place that is not built there yet, said the first time; a browser that cannot draw it. */
  timePasses: 'Time passes.', unbuilt: 'This place is not built in the new world yet. You see it as it was in 1987.', noWorld: 'This browser cannot draw the new world. You see the game as it was in 1987.',
  /** The small readout, for whoever wants to know how fast it runs. */
  meter: (fps: number, step: number, of: number, size: string) => `${fps} pictures a second. Fineness ${step} of ${of}. ${size} dots.`,
  toll: (sounds: number, ready: string) => `Music: ${sounds} sounds, ready in ${ready} seconds.`,
  coins: 'Coins', noCoins: 'none',

  // ---- beside the picture ----
  level: (n: number) => `Level ${n}`, hitPoints: 'Hit points', food: 'Food', gold: 'Gold', view: 'What you see. The arrow keys walk and turn.', commands: 'Commands', words: 'What is said', goAhead: 'Press to go on', repeats: 'Space repeats it',
  journal: 'Journal', satchel: 'Satchel', menu: 'Menu', commandsShort: 'Commands',
  /** The three of the original's commands that take no turn here. Their first letters are their keys, like the others’. */
  gamespeed: 'Gamespeed', inventory: 'Inventory', end: 'End', endNote: 'save',
  nothing: 'Nothing', bareHands: 'bare hands', noArmour: 'none', none: 'Nothing',
  yes: 'Yes', no: 'No', north: 'North', east: 'East', south: 'South', west: 'West', ahead: 'Ahead', right: 'Turn right', behind: 'Step back', left: 'Turn left', done: 'Done', all: (n: string) => `All ${n}`, most: (n: string) => `The most, ${n}`, howMany: 'How many', less: 'Fewer', more: 'More',
  items: 'Items', prices: 'Prices', goldIs: 'Gold', free: '',

  // ---- places ----
  museum: 'The Galactic Museum', lands: ['Tarmalon', 'The Three Sisters', 'The Warlord’s island', 'Over the sea'], castle: 'Kelfor Castle', fortress: 'The fortress', dungeons: ['', 'The Pirate’s Lair', 'Armak', 'The Four Jewel Dungeon'], floor: (n: number) => `level ${n}`,

  // ---- the counters whose names are not written over the door ----
  counters: { bank: 'Convenience Bank', lender: 'Friendly Lending Association', jailer: 'The jailer', mint: 'The mint', buyback: (name: string) => `${name} Buy-Back Shop` },

  // ---- the map, and what the houses turned out to be ----
  mapName: 'Map', trades: { food: 'Food', weapons: 'Weapons', armor: 'Armor', travel: 'Travel', magic: 'Magic', healer: 'Healer', bank: 'Bank', lender: 'Lender', buyback: 'Buys used arms', fortune: 'Fortunes', school: 'School', blackjack: 'Blackjack', flipflop: 'Flip-Flop', mint: 'Mint', jailer: 'Jail' },
  map: { unseen: 'You have seen nothing of it yet.', none: 'There is no map of this place.', noCompass: 'Without a compass you could not say which way is which.', houses: 'Houses are named once somebody in them has served you.', things: ['Gas vent', 'Hole in the floor', 'Slime', 'Trip wire', 'Hole in the ceiling', 'Chest', 'Box'], up: 'One level up', down: 'One level down' },
  // ---- the menu ----
  over: { title: 'The end', text: 'Your name stays in the museum. The game is kept as it stands.' },
  resume: 'Back to the game', saveOrLoad: 'Save or load', saveNote: 'Saves after every turn', settingsNote: 'Speed, sound and text size', helpNote: 'Keyboard, touch and controller', aboutNote: 'Where this book comes from', toTitle: 'Return to the title', toTitleNote: 'Your game is saved', day: (n: number) => `Day ${n}`, shut: 'Back to the game',
  saves: { lead: 'Your game is saved after every turn. Keep a copy here before you try something rash.', choose: 'Choose a saved game to go on with.', auto: 'After every turn', latest: 'Your latest game', slot: (n: number) => `Save ${n}`, before: 'Previous game', empty: 'Empty', none: 'No game yet.', here: 'Save here', load: 'Load', drop: 'Delete', yesLoad: 'Yes, load it', yesSave: 'Yes, replace it', yesDrop: 'Yes, delete it', no: 'No', saved: (n: string) => `Saved in ${n}.`, dropped: (n: string) => `${n} has been cleared.`, failed: 'Your browser would not keep the game. Private browsing or a full disk can cause that. It goes on for as long as this page is open.', where: 'Your saves are kept in this browser, on this device.', memory: 'This browser keeps nothing for this page. Your saves last for as long as it is open.', card: (name: string, level: number, day: number) => `${name}, level ${level}, day ${day}` },
  settingsPage: {
    comfort: 'Comfort', text: 'Text size', normal: 'Normal', large: 'Large', largest: 'Largest', motion: 'Screen motion', full: 'Full', less: 'Reduced', motionNote: 'With reduced motion nothing glides or flickers, and time never passes by itself.', stick: 'Drag on the picture to walk', on: 'On', off: 'Off',
    look: 'The picture', solid: 'The new world', original: 'As it was in 1987', meter: 'Show how fast it runs', lookNote: 'Places that are not built yet in the new world are shown as they were in 1987.',
    game: 'Game', speed: 'Gamespeed', speeds: ['1, fast', '2', '3', '4', '5, slow'], speedNote: (s: string) => `If you wait ${s} seconds at this speed, you lose your turn.`, speedCalm: 'With reduced motion you may wait as long as you like.', speech: 'Long speeches', letters: 'Letter by letter', pages: 'A page at a time',
    sound: 'Sound', soundOn: 'On', soundOff: 'Off', volume: 'Volume', effects: 'Effects', music: 'Music', soundNote: 'Every sound comes from the original game. In the new world the theme is an orchestral recording, and a band plays in the open country and in the museum.',
    buzz: 'Controller rumble', pad: 'Controller', noPad: 'No controller found. Connect one and press a button.', havePad: (n: string) => `Connected: ${n}`,
  },
  help: {
    lead: 'You are a poor peasant with a stolen scroll, a gold armband and two green coins. Everything else is for you to find out.',
    walk: 'Walking', walkText: ['Arrow keys walk. In the museum and the dungeons, up steps ahead, down steps back, left and right turn you.', 'On a touch screen, put a thumb on the picture and lean the way you want to go. On a controller, use the stick or the cross.', 'Click or tap the picture to go one step that way. Hold to keep going.'],
    verbs: 'Commands', verbsText: ['Every command goes by its first letter, as in 1987. Only those that mean something where you stand are shown.', 'The one marked with an arrow is the last one you used. Space, or the controller’s A, does it again.', 'Xamine everything.'],
    time: 'Time', timeText: ['Nothing happens until you act, unless you wait too long. Then you lose your turn.', 'It never passes while a menu is open or a question is waiting.'],
    keys: 'Keys', keyList: [['Arrow keys', 'walk and turn'], ['A letter', 'the command that begins with it'], ['Space', 'the last command again'], ['Y, N', 'yes and no'], ['1 to 9, 0', 'choose from a list'], ['Enter', 'choose, or go on'], ['V', 'map'], ['J', 'journal'], ['I', 'satchel, the original’s inventory'], ['G', 'gamespeed'], ['Esc', 'menu']] as [string, string][],
  },
  // The first of these names the makers as the original's own credits do (credits1 to credits3 in src/words/story.ts). THE PAGE'S OWN, for Paul to copy edit.
  aboutPage: ['Legacy of the Ancients was written by John and Charles Dougherty and published in 1987. Its music and sounds are by Johnny Klonaris, its artwork by Dan Stechow, Roseann Miller, C&J Dougherty and Ron Vanlent.', 'This is that game, rebuilt from the original so that it runs in a web browser. Its rules, maps, words, pictures and sounds are the original’s.', 'You are looking at it as it was drawn then: sixteen colours, whole dots, nothing smoothed.', 'It is one of four books, each made from a game of the 1980s: The Book of Questron, The Book of Landor, The Book of the Ancients and The Book of Blacksilver.'],
  ago: { earlier: 'Earlier', now: 'Just now', minutes: (n: number) => `${n} minute${n > 1 ? 's' : ''} ago`, today: (t: string) => `Today, ${t}`, on: (d: string, t: string) => `${d}, ${t}` },
  // ---- satchel and journal ----
  bag: { weapons: 'Weapons', armour: 'Armor', things: 'Things', coins: 'Coins', spells: 'Spells', you: 'You', inHand: 'in use', worn: 'worn', held: 'in hand', wield: 'Use', wear: 'Wear', hold: 'Hold', empty: 'Nothing', scroll: 'Leather scroll', bank: 'In the bank', strength: 'Strength', agility: 'Agility', endurance: 'Endurance', charm: 'Charm', intelligence: 'Intelligence', mailFor: (t: string) => `Mail for ${t}`, turn: 'Changing what you use takes a turn.', not: 'You can change it once this is settled.' },
  diary: { places: 'Houses you know', lead: 'What has been said to you, the latest first.', empty: 'Nothing yet. What you are told and what you read is written down here, day by day.' },
  // ---- the games played by hand ----
  contest: { go: 'Begin', wait: 'Wait…', stands: (bet: string, red: boolean) => `${bet} gold on ${red ? 'red' : 'white'}`, practice: 'A practice try', chosen: (n: number) => `Bucket ${n}`, pays: (n: number) => (n === 1 ? 'pays your bet' : n === 2 ? 'pays double' : 'pays five times'), block: 'Face each firebolt as it reaches you.', shoot: 'Turn to a firebolt and shoot it before it arrives.', blockKeys: 'The arrow keys turn you.', shootKeys: 'The arrow keys turn you and space shoots.', touch: 'Press the side it comes from.' },
  fault: 'Something went wrong, and your last move was taken back.',
} as const;
