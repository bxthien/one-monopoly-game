import type { LocaleData } from './types.js';

export const en: LocaleData = {
  "meta": {
    "pageTitle": "ONE Monopoly — Ocean Network Express Board Game",
    "numberLocale": "en-US"
  },
  "errors": {
    "cannotCreateRoom": "Could not create room!",
    "cannotJoinRoom": "Could not join room!",
    "notConnected": "Not connected to the game room.",
    "startTimeout": "Did not receive confirmation to start the voyage.",
    "actionTimeout": "Did not receive confirmation from the game room.",
    "actionFailed": "Action failed."
  },
  "reactions": {
    "🚢": "ship",
    "📦": "cargo",
    "💸": "money",
    "👏": "applause",
    "🔥": "fire",
    "🛟": "lifebuoy"
  },
  "compass": {
    "0": "east",
    "90": "south",
    "180": "west",
    "270": "north"
  },
  "bots": {
    "firstMate": "AI First Mate",
    "navigator": "AI Navigator",
    "commodore": "AI Commodore",
    "emptyFleet": "Empty Fleet",
    "coastalCarrier": "Coastal Carrier"
  },
  "specialTiles": {
    "GO": "Singapore Hub (GO)",
    "CUSTOMS_HOLD": "Customs Hold",
    "FREE_ANCHOR": "Suez & Panama Canal",
    "CANAL": "Suez & Panama Canal",
    "GO_TO_HOLD": "Go to Customs Hold",
    "MARKET-1": "Market Dynamics",
    "MARKET-2": "Market Dynamics",
    "OPS-1": "Operations & Incidents",
    "OPS-2": "Operations & Incidents",
    "CARBON-TAX": "Carbon Emissions Tax",
    "ONE-QUOTE": "ONE QUOTE Platform",
    "ECO-CALC": "ONE Eco Calculator",
    "VSS": "VSS Service Line",
    "MD2": "MD2 Service Line",
    "FE2": "FE2 Service Line",
    "PS3": "PS3 Service Line"
  },
  "cards": {
    "MKT-01": {
      "title": "Global Freight Rate Spike (GRI Peak)",
      "description": "Global container freight index hits record high. Receive $200M additional freight revenue."
    },
    "MKT-02": {
      "title": "Year-End Dividend from ONE Corp",
      "description": "ONE announces business profits exceeding target. Receive $100M dividend."
    },
    "MKT-03": {
      "title": "USD/JPY Exchange Rate Fluctuation",
      "description": "Favorable foreign exchange rate for chartering contracts. Receive $50M."
    },
    "MKT-04": {
      "title": "Express Voyage to Singapore",
      "description": "Urgent deployment to Singapore Global Hub. Advance directly to GO and collect $200M."
    },
    "MKT-05": {
      "title": "Asia-Europe Route Survey",
      "description": "Advance directly to Rotterdam Port (NLRTM - Tile 15). If passing GO, collect $200M."
    },
    "MKT-06": {
      "title": "Empty Container Repositioning Costs",
      "description": "Container deficit at inland depots requires repositioning. Pay $150M logistics fee."
    },
    "MKT-07": {
      "title": "Green Maritime Fund Contribution",
      "description": "Contribute $50M to ONE carbon reduction and decarbonization programs."
    },
    "MKT-08": {
      "title": "Green Port Standards Assessment Fee",
      "description": "Terminal maintenance: Pay $25M per container lot and $100M per ONE Innovation Mega-Vessel."
    },
    "MKT-09": {
      "title": "THE Alliance Partnership Agreement",
      "description": "Alliance partners settle shared terminal dues. Collect $50M from every player."
    },
    "MKT-10": {
      "title": "Authorized Economic Operator (AEO) Pass",
      "description": "Priority customs clearance pass. Keep this pass to exit Customs Hold free of charge or trade later."
    },
    "OPS-01": {
      "title": "Suez Canal Emergency Congestion",
      "description": "Maritime authority reports blockage. Reroute directly to Suez & Panama Canal Transit (Tile 16)."
    },
    "OPS-02": {
      "title": "Sudden Offshore Sea Storm",
      "description": "Hire tugboats for $25M to maintain position, or drift back 3 tiles and resolve destination."
    },
    "OPS-03": {
      "title": "Suspected VGM Weight Discrepancy",
      "description": "Port authority orders vessel detention for inspection. Go directly to Customs Hold (Tile 8). Do not pass GO."
    },
    "OPS-04": {
      "title": "Green Lane Customs Clearance Pass",
      "description": "Exempt from customs inspection. Keep this card to exit Customs Hold at any time without fees."
    },
    "OPS-05": {
      "title": "Maritime Search and Rescue Subsidy",
      "description": "Completed emergency tug assistance at open sea. Receive $100M maritime subsidy."
    },
    "OPS-06": {
      "title": "Flagship Main Engine Overhaul",
      "description": "Scheduled propulsion shaft and main turbocharger maintenance. Pay $100M."
    },
    "OPS-07": {
      "title": "Stevedore Dock Labor Strike",
      "description": "Emergency overtime and terminal storage compensation: Pay $50M to each rival player."
    },
    "OPS-08": {
      "title": "Quayside Gantry Crane Upgrade",
      "description": "Periodic equipment upgrade: Pay $40M per container lot and $115M per ONE Innovation Mega-Vessel."
    },
    "OPS-09": {
      "title": "Marine Cargo Insurance Settlement",
      "description": "Insurance claims settled for reefer refrigeration equipment damages. Collect $150M."
    },
    "OPS-10": {
      "title": "On-Time Delivery Performance Bonus",
      "description": "Quarterly operational schedule reliability ranks #1 globally. Collect $50M award."
    }
  },
  "missions": {
    "items": {
      "MISSION-1": {
        "title": "Vietnam – Americas Bridge",
        "description": "Simultaneously own Cai Mep Port (VNVUT), Los Angeles Port (USLAX), and PS3 Route."
      },
      "MISSION-2": {
        "title": "Japan – Singapore Heritage",
        "description": "Own Tokyo Flagship Hub (JPTYO), Busan Port (KRPUS), and 1 ONE Innovation Mega-Vessel (Level 5)."
      },
      "MISSION-3": {
        "title": "Digital & Green Pioneer",
        "description": "Own both ONE QUOTE, ONE Eco Calculator, and at least 1 Green Fuel Ready badge."
      },
      "MISSION-4": {
        "title": "Global Lifeline Emperor",
        "description": "Own at least 3 of the 4 Global Service Lines (VSS, MD2, FE2, PS3)."
      },
      "MISSION-5": {
        "title": "Express Asian Corridor",
        "description": "Own the complete Intra-Asia Route (Cat Lai, Cai Mep) and VSS Service Line."
      }
    },
    "objectives": {
      "innovation": "ONE Innovation Mega-Vessel (Lv.5)",
      "green-fleet": "Green Fuel Ready Badge"
    }
  },
  "tradeRestrictions": {
    "Ván chơi không còn nhận giao dịch.": "Trading is closed for this game.",
    "Bạn không thể giao dịch trong ván này.": "You cannot trade in this game.",
    "Bạn cần ít nhất $1M để đề nghị mua.": "You need at least $1M to make an offer.",
    "Tài sản không hợp lệ.": "Invalid asset.",
    "Chỉ có thể đề nghị mua tài sản thuộc sở hữu của thuyền trưởng khác.": "You can only bid on assets owned by another captain.",
    "Bạn đang sở hữu tài sản này.": "You already own this asset.",
    "Chủ sở hữu không thể giao dịch.": "The owner cannot trade right now.",
    "Tài sản đang được thế chấp.": "This asset is currently mortgaged.",
    "Tài sản đang có thỏa thuận chia sẻ chỗ.": "This asset has an active Slot Charter agreement.",
    "Cần bán hết công trình trong nhóm cảng trước khi giao dịch.": "Sell all containers in this port group before trading."
  },
  "serverReasons": {
    "Thuê tàu kéo trong bão": "Hired tugboat in storm",
    "Phí hoa tiêu Kênh Đào (Tăng tốc)": "Canal pilot fee (Full Ahead)",
    "Phí hoa tiêu Kênh Đào (Chuyển luồng)": "Canal pilot fee (Fast Transit)",
    "Đi qua Singapore Global Hub": "Passed Singapore Global Hub",
    "Sở hữu Huy hiệu Tàu Nhiên Liệu Xanh (Green Fuel Ready)": "Green Fuel Ready badge exemption",
    "Thẻ bài thưởng tiền": "Event card cash bonus",
    "Thẻ bài phạt tiền": "Event card penalty",
    "Bảo trì Lô container / Siêu tàu ONE Innovation": "Container lot / ONE Innovation maintenance",
    "Thu phí liên minh từ đối thủ": "Alliance dues collected from rivals",
    "Hỗ trợ đình công cho người chơi khác": "Labor strike compensation to other players",
    "Nộp phí thông quan tự nguyện": "Voluntary customs clearance fee",
    "Đổ đôi 3 lần liên tiếp": "Rolled doubles 3 times in a row",
    "Vi phạm quy định kiểm hóa": "Customs inspection detention",
    "Rơi vào ô Giữ tàu kiểm hóa": "Landed on Go to Customs Hold",
    "Nghi vấn vi phạm VGM": "Suspected VGM weight discrepancy",
    "Phí lưu bãi (Demurrage)": "Demurrage fee",
    "Thuế phát thải Carbon": "Carbon Emissions Tax"
  },
  "continents": [
    [
      "NORTH AMERICA",
      -105,
      49
    ],
    [
      "SOUTH AMERICA",
      -60,
      -15
    ],
    [
      "EUROPE",
      23,
      54
    ],
    [
      "AFRICA",
      18,
      7
    ],
    [
      "ASIA",
      85,
      46
    ],
    [
      "OCEANIA",
      135,
      -25
    ]
  ],
  "countries": [
    [
      "Vietnam",
      107.8,
      14.5
    ],
    [
      "Thailand",
      101,
      16
    ],
    [
      "Cambodia",
      104.7,
      12.6
    ],
    [
      "Malaysia",
      102.6,
      4.3
    ],
    [
      "Indonesia",
      113,
      -7.3
    ],
    [
      "China",
      111,
      30
    ],
    [
      "Japan",
      139.1,
      37.7
    ],
    [
      "South Korea",
      127.8,
      36.5
    ],
    [
      "Philippines",
      122.1,
      12.8
    ],
    [
      "India",
      77.2,
      22.3
    ],
    [
      "Pakistan",
      68.8,
      28.6
    ],
    [
      "Oman",
      56.4,
      20.4
    ],
    [
      "UAE",
      54.1,
      23.8
    ],
    [
      "Saudi Arabia",
      44.4,
      24.3
    ],
    [
      "Iran",
      53.2,
      32.6
    ],
    [
      "Spain",
      -3.9,
      40.4
    ],
    [
      "France",
      2,
      46.7
    ],
    [
      "Italy",
      12.7,
      43
    ],
    [
      "Germany",
      10.6,
      51.2
    ],
    [
      "UK",
      -1.8,
      53.1
    ],
    [
      "Poland",
      19.3,
      52.1
    ],
    [
      "Netherlands",
      5.5,
      52.3
    ],
    [
      "Sweden",
      15.5,
      60.2
    ],
    [
      "Greece",
      22.1,
      39.8
    ],
    [
      "Turkey",
      34.5,
      39.1
    ],
    [
      "Egypt",
      29.6,
      26.6
    ],
    [
      "Algeria",
      3.3,
      28.4
    ],
    [
      "USA",
      -100,
      38.5
    ],
    [
      "Canada",
      -104,
      55.4
    ],
    [
      "Mexico",
      -103,
      24.2
    ],
    [
      "Brazil",
      -51.5,
      -14.3
    ],
    [
      "Argentina",
      -64.3,
      -35.7
    ],
    [
      "Chile",
      -71,
      -32.8
    ],
    [
      "Peru",
      -74.4,
      -9.2
    ],
    [
      "Colombia",
      -73.1,
      5
    ],
    [
      "Panama",
      -80.6,
      8.4
    ],
    [
      "Australia",
      134.3,
      -25.5
    ]
  ],
  "common": {
    "appName": "ONE Monopoly",
    "online": "Connected",
    "connecting": "Connecting...",
    "room": "Room",
    "logs": "Log",
    "operationLog": "Operations Log",
    "emptyLog": "New voyage just started.",
    "leaveRoom": "Leave Room",
    "close": "Close",
    "you": "You",
    "bankrupt": "Bankrupt",
    "turnOf": "'s Turn",
    "yourTurn": "Your Turn",
    "round": "Round",
    "weatherClear": "Clear Sky",
    "weatherStorm": "Storm",
    "view2d": "2D",
    "view3d": "3D",
    "shipPosition": "Vessel Location",
    "chartHeading": "Nautical Chart",
    "fleet": "Fleet",
    "balance": "Balance",
    "customsPass": "Customs Pass",
    "passCount": "{{count}} pass(es)",
    "none": "None",
    "doubleRoll": "Doubles {{d1}}–{{d2}}",
    "doubleRollHint": "Roll again",
    "sky_dawn": "Dawn",
    "sky_day": "Noon",
    "sky_dusk": "Dusk",
    "sky_moonrise": "Moonrise",
    "sky_midnight": "Midnight",
    "sky_moonset": "Moonset",
    "stormTag": " · Storm"
  },
  "lobby": {
    "title": "Ocean Network Express",
    "subtitle": "Global Maritime Logistics Board Game",
    "createNew": "Create Room",
    "joinByCode": "Join by Code",
    "captainName": "Captain Name (Max 7 chars)",
    "captainPlaceholder": "Captain name...",
    "roomCode": "Room Code",
    "roomCodePlaceholder": "e.g. ONE-8888",
    "selectToken": "Select Vessel Token",
    "rotateHint": "Drag or use arrow keys to rotate.",
    "createButton": "CREATE ROOM",
    "joinButton": "JOIN ROOM",
    "roomTitle": "Fleet Headquarters",
    "roomCodeLabel": "Room Code:",
    "copyCode": "Copy",
    "copied": "Copied!",
    "vesselsInRoom": "Vessels in Dock",
    "ready": "Ready",
    "notReady": "Standby",
    "readyButton": "READY",
    "unreadyButton": "CANCEL READY",
    "startButton": "START VOYAGE",
    "minPlayersHint": "Need at least 2 players to sail.",
    "leaveButton": "Leave Fleet"
  },
  "actions": {
    "rolling": "Rolling dice...",
    "moving": "Vessel sailing to destination port...",
    "rollDice": "ROLL DICE",
    "endTurn": "END TURN",
    "buyPortTitle": "PORT INVESTMENT DECISION",
    "buyPortPrompt": "You have docked at unowned {{name}}.",
    "price": "Price:",
    "buyPortButton": "INVEST & PURCHASE (${{price}}M)",
    "skipBuyButton": "SKIP PURCHASE",
    "takeoverTitle": "HOSTILE PORT TAKEOVER",
    "takeoverPrompt": "Rival port {{name}} is available for acquisition from {{owner}}.",
    "takeoverPrice": "Acquisition Price (1.3x):",
    "takeoverButton": "ACQUIRE PORT (${{price}}M)",
    "skipTakeoverButton": "DECLINE TAKEOVER",
    "upgradeContainer": "ADD CONTAINER (${{cost}}M)",
    "upgradeGreenFleet": "UPGRADE GREEN FLEET (${{cost}}M)",
    "inCustomsHold": "VESSEL DETAINED IN CUSTOMS HOLD",
    "holdTurnsRemaining": "Detained for inspection. Remaining turns: {{turns}}",
    "payHoldFine": "PAY CLEARANCE FEE ($150M)",
    "useCustomsPass": "USE CUSTOMS PASS (FREE)",
    "rollForDoubles": "ROLL FOR DOUBLES TO EXIT",
    "debtTitle": "DEBT SETTLEMENT REQUIRED",
    "debtPrompt": "You owe ${{amount}}M to {{creditor}}. Liquidate assets to pay.",
    "settleDebt": "SETTLE DEBT (${{amount}}M)",
    "declareBankruptcy": "DECLARE BANKRUPTCY",
    "slotCharterTitle": "SLOT CHARTER OFFER: \"AS ONE, WE CAN\"",
    "slotCharterPrompt": "{{requester}} requests slot chartering at {{port}} for 50% rent (${{rent}}M).",
    "acceptCharter": "ACCEPT PARTNERSHIP (50/50)",
    "declineCharter": "DECLINE (COLLECT 100%)",
    "awaitingCharterResponse": "Waiting for port owner to respond to slot charter offer..."
  },
  "canal": {
    "title": "SUEZ & PANAMA CANAL TRANSIT",
    "subtitle": "Global Maritime High-Speed Corridor",
    "prompt": "Your vessel has entered the international transit canal. Choose navigation route:",
    "transitTitle": "FAST TRANSIT TO SERVICE LINE OR OWNED PORT",
    "transitDesc": "Pay pilot fee ${{fee}}M to cruise directly to a chosen global route.",
    "selectDestination": "Select Destination Port:",
    "transitButton": "CRUISE VIA CANAL (${{fee}}M)",
    "rollAgainTitle": "EMERGENCY FULL AHEAD (ROLL AGAIN)",
    "rollAgainDesc": "Pay pilot fee ${{fee}}M for an immediate bonus dice roll.",
    "rollAgainButton": "FULL AHEAD (${{fee}}M)",
    "skipTitle": "SAFE HARBOR ANCHORAGE",
    "skipDesc": "Anchor in canal harbor and end turn normally (Free).",
    "skipButton": "SKIP TRANSIT ($0M)",
    "waitingOther": "Active vessel is choosing canal transit route...",
    "serviceLineTag": "Service Line",
    "ownedPortTag": "Your Port"
  },
  "storm": {
    "title": "SUDDEN OFFSHORE SEA STORM",
    "actionTitle": "Sea Storm Response",
    "prompt": "A violent gale hits your maritime corridor. Choose emergency protocol:",
    "hireTug": "HIRE TUGBOAT (${{fee}}M)",
    "hireTugDesc": "Secure position and remain on current tile.",
    "hireTugDescOk": "Secure vessel position on current tile.",
    "hireTugDescShort": "Balance ${{balance}}M, insufficient to hire tugboat.",
    "drift": "DRIFT IN STORM ({{steps}} TILES)",
    "driftDesc": "Drift backward 3 tiles and resolve destination port.",
    "driftChoice": "Drift in Storm · Back {{steps}} tiles",
    "driftTimeoutHint": "When time expires, vessel drifts back automatically.",
    "waitingOther": "Active vessel is deciding storm navigation response...",
    "waitingDrift": "{{name}} is deciding storm response. If drifting, vessel will drift {{steps}} tiles to {{dest}}.",
    "canBuyNotice": "Available to buy for ${{price}}M",
    "cannotBuyNotice": "Purchase price ${{price}}M · Insufficient balance",
    "mortgagedArrival": "Tariff $0M · Port is mortgaged",
    "ownPortArrival": "Tariff $0M · Your port",
    "ownPortArrivalOther": "Tariff $0M · Port owned by {{name}}",
    "tariffArrival": "Tariff: ${{rent}}M"
  },
  "property": {
    "modalTitle": "Port & Infrastructure Dossier",
    "closeAria": "Close port details",
    "owner": "Owner",
    "unowned": "Unclaimed Port",
    "unclaimed": "Unclaimed",
    "purchasePrice": "Purchase Price",
    "status": "Status",
    "currentTariff": "Current Tariff",
    "diceTariff": "Tariff by Dice",
    "listedRent": "Current Tariff",
    "diceRent": "Tariff Multiplier",
    "mortgaged": "Mortgaged",
    "monopolyMultiplier": "Complete route group — 2× base tariff",
    "greenFleetBadge": "Green Fleet Ready",
    "greenFleetNote": "Exempt from Carbon Tax + ${{bonus}}M ESG Score",
    "slotCharterBadge": "Slot Charter Active (50/50)",
    "slotCharterNote": "Revenue shared equally with {{partner}} on next visit.",
    "slotCharterShareNote": "{{owner}} and {{partner}} split rent equally on the next visit.",
    "rentSchedule": "Tariff Schedule",
    "serviceLineSchedule": "Service Line Schedule",
    "baseRent": "Base Tariff",
    "fullGroupUnimproved": "Full Route, Unimproved",
    "activeMonopolyTag": "✨ ACTIVE (x2)",
    "containerLevel1": "1 Magenta Container Lot",
    "containerLevel2": "2 Magenta Container Lots",
    "containerLevel3": "3 Magenta Container Lots",
    "containerLevel4": "4 Magenta Container Lots",
    "megaTerminal": "ONE Innovation (24K TEU Flagship)",
    "service1": "1 Service Line",
    "service2": "2 Service Lines",
    "service3": "3 Service Lines",
    "service4": "Full 4 Global Service Lines",
    "infra1": "1 Digital Platform",
    "infra2": "Both Digital Platforms",
    "infraMultiplier1": "4 × Dice Total",
    "infraMultiplier2": "10 × Dice Total",
    "buildContainer": "BUILD CONTAINER (${{cost}}M)",
    "upgradeTerminal": "Upgrade to ONE Innovation",
    "upgradeLot": "Build Container (+${{cost}}M)",
    "sellContainer": "SELL CONTAINER (+${{refund}}M)",
    "sellBtn": "Sell (Refund ${{refund}}M)",
    "mortgagePort": "MORTGAGE PORT (+${{val}}M)",
    "mortgageBtn": "Mortgage (+${{val}}M)",
    "unmortgagePort": "LIFT MORTGAGE (-${{cost}}M)",
    "unmortgageBtn": "Lift Mortgage (-${{cost}}M)",
    "upgradeGreen": "UPGRADE GREEN FLEET (${{cost}}M)",
    "upgradeGreenBtn": "Upgrade Green Fleet (+${{cost}}M)",
    "dockRuleFirstVisit": "First visit allows port purchase only; subsequent visits permit up to 1 upgrade.",
    "dockRuleRevisit": "Upgrades (max 1) are only allowed when your vessel visits this port.",
    "needDockHint": "⚠️ Vessel must be docked at this port to build containers or upgrade green fleet."
  },
  "card": {
    "marketKicker": "MARKET DYNAMICS CARD",
    "opsKicker": "OPERATIONS & INCIDENTS CARD",
    "continueVoyage": "CONTINUE VOYAGE ➔",
    "understood": "UNDERSTOOD"
  },
  "mission": {
    "header": "PREMIER ALLIANCE",
    "subHeader": "Strategic Secret Mission",
    "hide": "Hide",
    "view": "View",
    "reward": "Reward:",
    "targets": "Voyage Objectives:",
    "claimButton": "CLAIM REWARD (+${{reward}}M)",
    "checkingContract": "Verifying contract conditions...",
    "completedTag": "COMPLETED",
    "specialAssets": "Special Strategic Assets",
    "customsClearance": "Customs Clearance Pass:",
    "hasPasses": "{{count}} pass(es)",
    "noPasses": "None"
  },
  "gameOver": {
    "title": "VOYAGE COMPLETE",
    "winnerBadge": "GLOBAL LOGISTICS CHAMPION",
    "victoryMsg": "{{name}} has outmaneuvered all rivals to dominate the global shipping network!",
    "standings": "Final Fleet Standings",
    "playAgain": "PLAY AGAIN",
    "championKicker": "ONE VOYAGE CHAMPION",
    "championSub": "Has dominated the global shipping network and outcompeted all maritime rivals!",
    "finalNetWorth": "FINAL NET WORTH"
  },
  "logs": {
    "diceRolled": "🎲 Rolled {{d1}} + {{d2}} = {{total}}",
    "stormTug": "⚓ Hired tugboat to hold position for ${{fee}}M",
    "stormDrift": "🌊 Vessel drifted back {{steps}} tiles in storm",
    "passedGo": "🏁 Passed Singapore Hub, collected ${{reward}}M",
    "tilePurchased": "🏗️ Purchased #{{tileId}} for ${{price}}M",
    "takeover": "⚓ {{buyer}} acquired {{tileName}} from {{prevOwner}} (${{price}}M)!",
    "demurragePaid": "💸 Paid ${{amount}}M demurrage fee",
    "sentToHold": "⚓ Vessel detained in Customs Hold: {{reason}}",
    "releasedFromHold": "🚢 Vessel cleared customs",
    "containerBuilt": "📦 Upgraded container to level {{level}}",
    "containerSold": "💰 Sold container, refunded ${{refund}}M",
    "greenFleetUpgraded": "🌱 Upgraded to Green Fuel Fleet",
    "slotCharterAccepted": "🤝 \"As ONE, We Can\": Slot charter accepted (50% tariff)",
    "slotCharterRentSplit": "⚓ Port owner received ${{owner}}M, partner received ${{split}}M",
    "missionCompleted": "🎯 Completed {{title}} (+${{reward}}M)!",
    "carbonTaxExempted": "🌱 100% Carbon Tax exemption with Green Fuel Fleet",
    "playerBankrupt": "💥 A player has declared bankruptcy!",
    "canalTransit": "🚢 {{player}} paid ${{fee}}M pilot fee to cruise via canal to {{dest}}",
    "canalRollAgain": "⚡ {{player}} paid ${{fee}}M pilot fee for emergency full ahead roll",
    "canalSkip": "⚓ {{player}} anchored safely in canal harbor",
    "unnamedPlayer": "Player",
    "rivalPlayer": "Rival"
  },
  "tile": {
    "hold": "HOLD",
    "anchor": "ANCHOR",
    "canal": "CANAL",
    "toHold": "TO HOLD",
    "mkt": "MKT",
    "ops": "OPS",
    "carbon": "CARBON",
    "quote": "QUOTE",
    "eco": "ECO",
    "mortgaged": "MORTGAGED",
    "customsHold": "CUSTOMS",
    "freeAnchor": "ANCHOR",
    "goToHold": "TO HOLD",
    "marketCard": "MARKET",
    "opsCard": "OPS",
    "fullRoute": "✨ FULL ROUTE"
  },
  "quickChats": {
    "charter": "Slot Charter deal?",
    "trade": "Trade this port?",
    "storm": "Watch out, storm!",
    "hurry": "Your turn, hurry up!",
    "nice": "Brilliant move!",
    "gg": "Great game, GG!"
  },
  "tokens": {
    "ONE_APUS": {
      "label": "ONE Apus Vessel",
      "shortName": "APUS",
      "desc": "Ultra Large Container Vessel (ONE Magenta)"
    },
    "ONE_MAGENTA": {
      "label": "ONE Magenta Vessel",
      "shortName": "MAGENTA",
      "desc": "ONE Flagship Container Vessel (ONE Magenta)"
    },
    "GANTRY_CRANE": {
      "label": "Port Gantry Crane",
      "shortName": "CRANE",
      "desc": "Quayside container gantry crane (Amber Gold)"
    },
    "CONTAINER_TRUCK": {
      "label": "ONE Container Truck",
      "shortName": "TRUCK",
      "desc": "Intermodal highway tractor (Maritime Blue)"
    },
    "FREIGHT_TRAIN": {
      "label": "Intermodal Freight Train",
      "shortName": "TRAIN",
      "desc": "Rail freight locomotive (Emerald Green)"
    },
    "REEFER_TRUCK": {
      "label": "Reefer Cold Chain Truck",
      "shortName": "REEFER",
      "desc": "Temperature-controlled reefer hauler (Arctic Cyan)"
    },
    "PILOT_BOAT": {
      "label": "Harbor Pilot Boat",
      "shortName": "PILOT",
      "desc": "Navigation channel escort pilot boat (Maritime Red)"
    },
    "BUNKER_BARGE": {
      "label": "LNG Bunkering Barge",
      "shortName": "BUNKER",
      "desc": "Green LNG maritime refueling barge (Violet)"
    },
    "WOODLAND_SPRITE": {
      "label": "Woodland Sprite",
      "shortName": "SPRITE",
      "desc": "Custom Forest Spirit character (Preview)"
    }
  },
  "groups": {
    "INTRA_ASIA": "Intra-Asia Route",
    "MIDDLE_EAST": "Asia – Middle East Route",
    "MEDITERRANEAN": "Mediterranean Route",
    "NORTH_EUROPE": "North Europe Route",
    "TRANS_PACIFIC_WEST": "Trans-Pacific West",
    "TRANS_PACIFIC_EAST": "Trans-Pacific East",
    "LATIN_AMERICA": "Americas Route (US East & LatAm)",
    "GLOBAL_HUB": "Global Flagship Hub"
  },
  "sides": {
    "1": "Side 1 (Asia – Middle East)",
    "2": "Side 2 (Mediterranean – North Europe)",
    "3": "Side 3 (Trans-Pacific)",
    "4": "Side 4 (Americas – Global Hub)"
  },
  "rivals": {
    "standard": {
      "name": "First Mate AI (Bot)",
      "shortName": "First Mate",
      "description": "Targets high-freight voyages and competes for contracts."
    },
    "equipment": {
      "name": "Empty Fleet (Bot)",
      "shortName": "Empty Fleet",
      "description": "Prioritizes repositioning surplus empties to deficit ports."
    },
    "coastal": {
      "name": "Coastal Carrier (Bot)",
      "shortName": "Coastal Line",
      "description": "Prefers nearby ports and feeder routes for fast turnaround."
    }
  },
  "ports": {
    "SGSIN": {
      "name": "Singapore",
      "country": "Singapore",
      "fact": "The Singapore Strait links the Strait of Malacca to the South China Sea along the main Indian–Pacific shipping lane."
    },
    "VNSGN": {
      "name": "Cat Lai",
      "country": "Vietnam",
      "fact": "Cat Lai sits along the Dong Nai River, where barges shuttle containers from inland river terminals."
    },
    "VNVUT": {
      "name": "Cai Mep",
      "country": "Vietnam",
      "fact": "The Cai Mep – Thi Vai deep-water complex accommodates ultra-large vessels sailing direct to Europe and the Americas."
    },
    "THLCH": {
      "name": "Laem Chabang",
      "country": "Thailand",
      "fact": "Laem Chabang sits on the Gulf of Thailand and serves as Thailand’s main deep-sea container and Ro-Ro gateway."
    },
    "AEJEA": {
      "name": "Jebel Ali",
      "country": "UAE",
      "fact": "Jebel Ali is the largest man-made harbor in the Middle East, southwest of Dubai on the Persian Gulf."
    },
    "GRPIR": {
      "name": "Piraeus",
      "country": "Greece",
      "fact": "Piraeus is the maritime gateway of Athens, connecting Mediterranean container trades and Aegean ferries."
    },
    "ITGOA": {
      "name": "Genoa",
      "country": "Italy",
      "fact": "The historic Lanterna lighthouse marks the entrance to the Port of Genoa on Italy’s Ligurian coast."
    },
    "ESVLC": {
      "name": "Valencia",
      "country": "Spain",
      "fact": "Valencia faces the Mediterranean and is Spain’s busiest container port for Iberian and West Med trade."
    },
    "DEHAM": {
      "name": "Hamburg",
      "country": "Germany",
      "fact": "Hamburg is an inland tidal port reached by ocean vessels sailing up the Elbe River from the North Sea."
    },
    "NLRTM": {
      "name": "Rotterdam",
      "country": "Netherlands",
      "fact": "Rotterdam sits on the Rhine–Meuse delta, transferring ocean cargo onto barges bound deep into Europe."
    },
    "KRPUS": {
      "name": "Busan",
      "country": "South Korea",
      "fact": "Busan sits at the southeastern tip of the Korean Peninsula, a premier Northeast Asian transshipment hub."
    },
    "CNYTN": {
      "name": "Yantian",
      "country": "China",
      "fact": "Yantian is a deep-water port east of Shenzhen on Dapeng Bay, backed by coastal mountains."
    },
    "USOAK": {
      "name": "Oakland",
      "country": "USA",
      "fact": "Oakland sits on the eastern shore of San Francisco Bay; vessels sail beneath the Golden Gate to the Pacific."
    },
    "USLAX": {
      "name": "Los Angeles",
      "country": "USA",
      "fact": "Located in San Pedro Bay, the Port of Los Angeles is guided by the Angels Gate Lighthouse at the breakwater."
    },
    "USSAV": {
      "name": "Savannah",
      "country": "USA",
      "fact": "Savannah’s container terminals line the Savannah River, linking the US Southeast to the Atlantic Ocean."
    },
    "BRSSZ": {
      "name": "Santos",
      "country": "Brazil",
      "fact": "Santos sits on Brazil’s Atlantic coast and is Latin America’s busiest container port, gateway to São Paulo."
    },
    "HKHKG": {
      "name": "Hong Kong",
      "country": "China",
      "fact": "The Kwai Tsing container terminals sit west of Victoria Harbour on the approach to the South China Sea."
    },
    "JPTYO": {
      "name": "Tokyo",
      "country": "Japan",
      "fact": "The Port of Tokyo sits at the northern head of Tokyo Bay, opening to the Pacific via the Uraga Channel."
    }
  }
} as const;
