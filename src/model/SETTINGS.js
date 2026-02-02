const DEFAULTS = {
	MAP_DIMENSIONS: {x: 20, y: 20}
};

const TILE_IDS = {
	BACKGROUND: 0,
	FLOOR: 1,
	WALL: 2,
	REDFLAG: 3,
	BLUEFLAG: 4,
	BOMB: 5,
	SPIKE: 6,
	POWERUP: 7,
	BOOST: 8,
	GATE: 9,
	BUTTON: 10,
	REDBOOST: 11,
	BLUEBOOST: 12,
	REDTEAMTILE: 13,
	BLUETEAMTILE: 14,
	YELLOWTEAMTILE: 15,
	TLWALL: 16,
	TRWALL: 17,
	BLWALL: 18,
	BRWALL: 19,
	PORTAL: 20,
	REDENDZONE: 21,
	BLUEENDZONE: 22,
	GRAVITYWELL: 23,
	YELLOWFLAG: 24,
	REDPORTAL: 25,
	BLUEPORTAL: 26,
	REDSPAWN: 27,
	BLUESPAWN: 28,
	REDPOTATO: 29,
	BLUEPOTATO: 30,
	YELLOWPOTATO: 31
};

const TILE_COLORS = {
	[TILE_IDS.BACKGROUND]: { red: 0, green: 0, blue: 0, alpha: 255 }, // Background
	[TILE_IDS.FLOOR]: { red: 212, green: 212, blue: 212, alpha: 255 }, // Floor (D4D4D4)
	[TILE_IDS.WALL]: { red: 120, green: 120, blue: 120, alpha: 255 }, // Wall (787878)
	[TILE_IDS.REDFLAG]: { red: 255, green: 0, blue: 0, alpha: 255 }, // Red Flag (FF0000)
	[TILE_IDS.BLUEFLAG]: { red: 0, green: 0, blue: 255, alpha: 255 }, // Blue Flag (0000FF)
	[TILE_IDS.YELLOWFLAG]: { red: 128, green: 128, blue: 0, alpha: 255 }, // Yellow Flag (808000)
	[TILE_IDS.REDENDZONE]: { red: 185, green: 0, blue: 0, alpha: 255}, // Red Endzone (B90000)
	[TILE_IDS.BLUEENDZONE]: { red: 25, green: 0, blue: 148, alpha: 255}, // Blue Endzone (190094)
	[TILE_IDS.BOOST]: { red: 255, green: 255, blue: 0, alpha: 255 }, // Boost (FFFF00)
	[TILE_IDS.BUTTON]: { red: 185, green: 122, blue: 87, alpha: 255 }, // Button (B97A57)
	[TILE_IDS.GATE]: { red: 0, green: 117, blue: 0, alpha: 255 }, // Gate (007500)
	[TILE_IDS.BOMB]: { red: 255, green: 128, blue: 0, alpha: 255 }, // Bomb (FF8000)
	[TILE_IDS.POWERUP]: { red: 0, green: 255, blue: 0, alpha: 255 }, // Powerup (00FF00)
	[TILE_IDS.SPIKE]: { red: 55, green: 55, blue: 55, alpha: 255 }, // Spike (373737)
	[TILE_IDS.REDTEAMTILE]: { red: 220, green: 186, blue: 186, alpha: 255 }, // Red Team Tile (DCBABA)
	[TILE_IDS.BLUETEAMTILE]: { red: 187, green: 184, blue: 221, alpha: 255 }, // Blue Team Tile (BBB8DD)
	[TILE_IDS.REDSPAWN]: { red: 155, green: 0, blue: 0, alpha: 255 }, // Red Spawn Tile (9B0000)
	[TILE_IDS.BLUESPAWN]: { red: 0, green: 0, blue: 155, alpha: 255 }, // Blue Spawn Tile (00009B)
	[TILE_IDS.PORTAL]: { red: 202, green: 192, blue: 0, alpha: 255}, // Portal (CAC000)
	[TILE_IDS.REDBOOST]: { red: 255, green: 115, blue: 115, alpha: 255 }, // Red Boost (FF7373)
	[TILE_IDS.BLUEBOOST]: { red: 115, green: 115, blue: 255, alpha: 255 }, // Blue Boost (7373FF)
	[TILE_IDS.TLWALL]: { red: 128, green: 112, blue: 64, alpha: 255 }, // 45° wall ◣ (807040)
	[TILE_IDS.TRWALL]: { red: 64, green: 128, blue: 80, alpha: 255 }, // 135° wall ◤ (408050)
	[TILE_IDS.BLWALL]: { red: 64, green: 80, blue: 128, alpha: 255 }, // 225° wall ◥ (405080)
	[TILE_IDS.BRWALL]: { red: 128, green: 64, blue: 112, alpha: 255 }, // 315° wall ◢ (804070)
	[TILE_IDS.REDPOTATO]: { red: 255, green: 128, blue: 128, alpha: 255 }, // Red Potato (FF8080)
	[TILE_IDS.BLUEPOTATO]: { red: 128, green: 128, blue: 255, alpha: 255 }, // Blue Potato (8080FF)
	[TILE_IDS.YELLOWPOTATO]: { red: 101, green: 101, blue: 0, alpha: 255 }, // Yellow Potato (656500)
	[TILE_IDS.GRAVITYWELL]: { red: 32, green: 32, blue: 32, alpha: 255 }, // Gravity Well (202020)
	[TILE_IDS.YELLOWTEAMTILE]: { red: 220, green: 220, blue: 186, alpha: 255 } // Yellow Team Tile (DCDCBA)
};

const TILE_COORDINATES = {
	[TILE_IDS.FLOOR]: {x: 13, y: 4},
	[TILE_IDS.REDFLAG]: {x: 14, y: 1},
	[TILE_IDS.BLUEFLAG]: {x: 15, y: 1},
	[TILE_IDS.BOMB]: {x: 12, y: 1},
	[TILE_IDS.SPIKE]: {x: 12, y: 0},
	[TILE_IDS.POWERUP]: {x: 12, y: 7},
	[TILE_IDS.GATE]: {x: 12, y: 3},
	[TILE_IDS.BUTTON]: {x: 13, y: 6},
	[TILE_IDS.REDTEAMTILE]: {x: 14, y: 4},
	[TILE_IDS.BLUETEAMTILE]: {x: 15, y: 4},
	[TILE_IDS.YELLOWTEAMTILE]: {x: 13, y: 5},
	[TILE_IDS.REDENDZONE]: {x: 14, y: 5},
	[TILE_IDS.BLUEENDZONE]: {x: 15, y: 5},
	[TILE_IDS.GRAVITYWELL]: {x: 13, y: 0},
	[TILE_IDS.YELLOWFLAG]: {x: 13, y: 1},
};



export { TILE_IDS, TILE_COLORS, DEFAULTS, TILE_COORDINATES };
