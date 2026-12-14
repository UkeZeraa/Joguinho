-- ============================================================
--  CRIADOURO CAÓTICO — configuração central do jogo
--  Tudo que dá para balancear (preços, chances, renda, eventos,
--  IDs de Robux, códigos) fica AQUI.
-- ============================================================

local Config = {}

Config.GameName = "CRIADOURO CAÓTICO"

-- ------------------------------------------------------------
-- Raridades (ordem importa: quanto maior "order", mais rara)
-- ------------------------------------------------------------
Config.Rarities = {
	Comum = { order = 1, color = Color3.fromRGB(200, 205, 215), scale = 3.0, announce = false },
	Incomum = { order = 2, color = Color3.fromRGB(70, 230, 90), scale = 3.4, announce = false },
	Raro = { order = 3, color = Color3.fromRGB(50, 160, 255), scale = 3.9, announce = false },
	["Épico"] = { order = 4, color = Color3.fromRGB(190, 70, 255), scale = 4.5, announce = false },
	["Lendário"] = { order = 5, color = Color3.fromRGB(255, 190, 20), scale = 5.4, announce = true },
	["Mítico"] = { order = 6, color = Color3.fromRGB(255, 50, 110), scale = 6.4, announce = true },
	Secreto = { order = 7, color = Color3.fromRGB(255, 255, 255), scale = 7.6, announce = true, rainbow = true },
}

Config.RarityOrder = { "Comum", "Incomum", "Raro", "Épico", "Lendário", "Mítico", "Secreto" }

-- ------------------------------------------------------------
-- Criaturas (personagens ORIGINAIS do jogo)
-- extra: orelhas | chapeu | antena | chifre | coroa | aleta | asas | topete
-- ------------------------------------------------------------
export type CreatureDef = {
	name: string,
	rarity: string,
	income: number,
	body: Color3,
	accent: Color3,
	extra: string,
}

Config.Creatures = {
	-- Comum
	sapo_torradeira = { name = "Sapo Torradeira", rarity = "Comum", income = 1, body = Color3.fromRGB(90, 220, 70), accent = Color3.fromRGB(190, 190, 200), extra = "antena" },
	pato_turbo = { name = "Pato Turbo", rarity = "Comum", income = 2, body = Color3.fromRGB(255, 230, 40), accent = Color3.fromRGB(255, 130, 20), extra = "topete" },
	batata_feliz = { name = "Batata Feliz", rarity = "Comum", income = 3, body = Color3.fromRGB(215, 165, 95), accent = Color3.fromRGB(120, 80, 40), extra = "chapeu" },
	meia_fedida = { name = "Meia Fedida", rarity = "Comum", income = 4, body = Color3.fromRGB(240, 240, 230), accent = Color3.fromRGB(150, 230, 60), extra = "orelhas" },
	-- Incomum
	gato_pizza = { name = "Gato Pizza", rarity = "Incomum", income = 10, body = Color3.fromRGB(255, 170, 60), accent = Color3.fromRGB(230, 40, 40), extra = "orelhas" },
	banana_ninja = { name = "Banana Ninja", rarity = "Incomum", income = 14, body = Color3.fromRGB(255, 225, 60), accent = Color3.fromRGB(30, 30, 40), extra = "chapeu" },
	melancia_brava = { name = "Melancia Brava", rarity = "Incomum", income = 18, body = Color3.fromRGB(240, 60, 80), accent = Color3.fromRGB(40, 170, 60), extra = "topete" },
	pinguim_dj = { name = "Pinguim DJ", rarity = "Incomum", income = 22, body = Color3.fromRGB(40, 50, 80), accent = Color3.fromRGB(0, 240, 255), extra = "antena" },
	-- Raro
	tubarao_tenis = { name = "Tubarão de Tênis", rarity = "Raro", income = 60, body = Color3.fromRGB(80, 150, 230), accent = Color3.fromRGB(255, 255, 255), extra = "aleta" },
	abacate_fortao = { name = "Abacate Fortão", rarity = "Raro", income = 80, body = Color3.fromRGB(110, 190, 60), accent = Color3.fromRGB(130, 80, 40), extra = "topete" },
	polvo_gamer = { name = "Polvo Gamer", rarity = "Raro", income = 100, body = Color3.fromRGB(255, 100, 200), accent = Color3.fromRGB(60, 255, 120), extra = "antena" },
	cachorro_foguete = { name = "Cachorro Foguete", rarity = "Raro", income = 120, body = Color3.fromRGB(230, 140, 70), accent = Color3.fromRGB(255, 60, 30), extra = "orelhas" },
	-- Épico
	hamster_astronauta = { name = "Hamster Astronauta", rarity = "Épico", income = 400, body = Color3.fromRGB(250, 200, 140), accent = Color3.fromRGB(170, 230, 255), extra = "antena" },
	coruja_neon = { name = "Coruja Neon", rarity = "Épico", income = 550, body = Color3.fromRGB(120, 60, 255), accent = Color3.fromRGB(0, 255, 200), extra = "asas" },
	tartaruga_turbo = { name = "Tartaruga Turbo", rarity = "Épico", income = 700, body = Color3.fromRGB(40, 200, 120), accent = Color3.fromRGB(255, 90, 0), extra = "chapeu" },
	-- Lendário
	dragao_pipoca = { name = "Dragão Pipoca", rarity = "Lendário", income = 2500, body = Color3.fromRGB(255, 80, 60), accent = Color3.fromRGB(255, 245, 200), extra = "asas" },
	unicornio_sorvete = { name = "Unicórnio Sorvete", rarity = "Lendário", income = 3500, body = Color3.fromRGB(255, 190, 230), accent = Color3.fromRGB(120, 230, 255), extra = "chifre" },
	rei_pudim = { name = "Rei Pudim", rarity = "Lendário", income = 5000, body = Color3.fromRGB(255, 200, 80), accent = Color3.fromRGB(140, 70, 20), extra = "coroa" },
	-- Mítico
	gatao_galaxia = { name = "Gatão Galáxia", rarity = "Mítico", income = 20000, body = Color3.fromRGB(60, 20, 140), accent = Color3.fromRGB(255, 100, 255), extra = "orelhas" },
	tubarao_trovao = { name = "Tubarão Trovão", rarity = "Mítico", income = 30000, body = Color3.fromRGB(30, 60, 160), accent = Color3.fromRGB(255, 255, 60), extra = "aleta" },
	fenix_chiclete = { name = "Fênix Chiclete", rarity = "Mítico", income = 45000, body = Color3.fromRGB(255, 80, 180), accent = Color3.fromRGB(255, 160, 40), extra = "asas" },
	-- Secreto
	rei_do_caos = { name = "Rei do Caos", rarity = "Secreto", income = 200000, body = Color3.fromRGB(20, 20, 25), accent = Color3.fromRGB(255, 0, 80), extra = "coroa" },
	bebe_cosmico = { name = "Bebê Cósmico", rarity = "Secreto", income = 350000, body = Color3.fromRGB(255, 255, 255), accent = Color3.fromRGB(0, 220, 255), extra = "chifre" },
} :: { [string]: CreatureDef }

-- Ordem de exibição no Índice
Config.CreatureOrder = {
	"sapo_torradeira", "pato_turbo", "batata_feliz", "meia_fedida",
	"gato_pizza", "banana_ninja", "melancia_brava", "pinguim_dj",
	"tubarao_tenis", "abacate_fortao", "polvo_gamer", "cachorro_foguete",
	"hamster_astronauta", "coruja_neon", "tartaruga_turbo",
	"dragao_pipoca", "unicornio_sorvete", "rei_pudim",
	"gatao_galaxia", "tubarao_trovao", "fenix_chiclete",
	"rei_do_caos", "bebe_cosmico",
}

-- ------------------------------------------------------------
-- Ovos. "weights" = chance (%) de cada raridade.
-- As chances são mostradas para o jogador (regra da Roblox para
-- itens aleatórios pagos).
-- ------------------------------------------------------------
export type EggDef = {
	id: string,
	name: string,
	price: number,
	robux: boolean?,
	color: Color3,
	spots: Color3,
	weights: { [string]: number },
}

Config.Eggs = {
	{ id = "comum", name = "Ovo Comum", price = 25, color = Color3.fromRGB(255, 250, 235), spots = Color3.fromRGB(120, 220, 255),
		weights = { Comum = 75, Incomum = 22, Raro = 3 } },
	{ id = "brilhante", name = "Ovo Brilhante", price = 600, color = Color3.fromRGB(120, 255, 160), spots = Color3.fromRGB(255, 255, 255),
		weights = { Comum = 30, Incomum = 50, Raro = 17, ["Épico"] = 3 } },
	{ id = "lava", name = "Ovo de Lava", price = 12000, color = Color3.fromRGB(255, 90, 30), spots = Color3.fromRGB(255, 230, 0),
		weights = { Incomum = 20, Raro = 55, ["Épico"] = 22, ["Lendário"] = 3 } },
	{ id = "cosmico", name = "Ovo Cósmico", price = 300000, color = Color3.fromRGB(80, 30, 200), spots = Color3.fromRGB(255, 120, 255),
		weights = { Raro = 30, ["Épico"] = 50, ["Lendário"] = 17, ["Mítico"] = 3 } },
	{ id = "caos", name = "Ovo do Caos", price = 8000000, color = Color3.fromRGB(25, 25, 30), spots = Color3.fromRGB(255, 0, 80),
		weights = { ["Épico"] = 35, ["Lendário"] = 45, ["Mítico"] = 19.5, Secreto = 0.5 } },
	{ id = "arcoiris", name = "Ovo Arco-Íris", price = 0, robux = true, color = Color3.fromRGB(255, 255, 255), spots = Color3.fromRGB(255, 0, 200),
		weights = { ["Lendário"] = 75, ["Mítico"] = 24, Secreto = 1 } },
} :: { EggDef }

-- ------------------------------------------------------------
-- Mutações: multiplicam a renda da criatura
-- ------------------------------------------------------------
Config.Mutations = {
	Dourado = { mult = 3, chance = 0.04, color = Color3.fromRGB(255, 205, 40), label = "DOURADO" },
	Neon = { mult = 8, chance = 0.012, color = Color3.fromRGB(0, 255, 230), label = "NEON" },
	ArcoIris = { mult = 25, chance = 0.003, color = Color3.fromRGB(255, 80, 200), label = "ARCO-ÍRIS" },
}
Config.MutationOrder = { "ArcoIris", "Neon", "Dourado" } -- sorteio da mais rara para a mais comum

-- ------------------------------------------------------------
-- Economia
-- ------------------------------------------------------------
Config.StartCoins = 150
Config.StartSlots = 8
Config.MaxSlots = 25 -- sem o passe VIP
Config.VipExtraSlots = 5
Config.SlotBaseCost = 400
Config.SlotCostGrowth = 2.6
Config.SellSeconds = 20 -- vender rende "renda x 20"
Config.IndexBonusPerCreature = 0.02 -- +2% de renda por criatura descoberta
Config.OfflineMaxSeconds = 2 * 60 * 60
Config.OfflineRate = 0.5
Config.HatchCooldown = 1.2

-- Rebirth: precisa de moedas, zera moedas/vagas/criaturas comuns,
-- mantém Míticos e Secretos, dá +50% de renda para sempre.
Config.RebirthBaseCost = 1000000
Config.RebirthCostGrowth = 5
Config.RebirthBonus = 0.5
Config.RebirthKeepRarity = 6 -- mantém criaturas com order >= 6

-- ------------------------------------------------------------
-- Roubo
-- ------------------------------------------------------------
Config.StealHoldTime = 1.5
Config.StealTimeout = 45
Config.StealCatchDistance = 7
Config.ThiefWalkSpeed = 13
Config.NormalWalkSpeed = 22
Config.LockDuration = 60
Config.LockCooldown = 120
Config.NewPlayerShield = 120 -- segundos de proteção ao entrar

-- ------------------------------------------------------------
-- Eventos de clima (rodam sozinhos)
-- ------------------------------------------------------------
Config.WeatherInterval = 5 * 60
Config.WeatherDuration = 100
Config.Weathers = {
	chuva_ouro = { name = "☀️ CHUVA DE OURO", desc = "Criaturas podem virar DOURADAS!", weight = 3, mutation = "Dourado", tint = Color3.fromRGB(255, 225, 120) },
	tempestade_neon = { name = "⚡ TEMPESTADE NEON", desc = "Criaturas podem virar NEON!", weight = 3, mutation = "Neon", tint = Color3.fromRGB(140, 120, 255) },
	lua_arcoiris = { name = "🌈 LUA ARCO-ÍRIS", desc = "Chance de ARCO-ÍRIS! Super raro!", weight = 1, mutation = "ArcoIris", tint = Color3.fromRGB(255, 160, 230) },
	chuva_moedas = { name = "💰 CHUVA DE MOEDAS", desc = "Pegue as moedas que caem do céu!", weight = 3, tint = Color3.fromRGB(255, 240, 160) },
	sorte_dupla = { name = "🍀 SORTE EM DOBRO", desc = "Sorte x2 para todo mundo!", weight = 3, luck = 2, tint = Color3.fromRGB(150, 255, 150) },
	frenesi = { name = "🔥 FRENESI DE RENDA", desc = "Toda renda vale x2!", weight = 2, income = 2, tint = Color3.fromRGB(255, 150, 110) },
}
Config.WeatherMutateEvery = 8 -- a cada X s, cada criatura tem chance de mutar
Config.WeatherMutateChance = 0.025

-- Admins podem forçar eventos no chat: /evento chuva_ouro
-- Coloque aqui o seu UserId (número) e o dos YouTubers parceiros.
Config.Admins = {} :: { number }

-- ------------------------------------------------------------
-- Robux: crie os passes/produtos no Creator Hub e cole os IDs.
-- Enquanto o ID for 0 o botão aparece como "em breve".
-- ------------------------------------------------------------
Config.GamePasses = {
	DoubleCoins = { id = 0, name = "💰 Moedas x2", desc = "Toda renda em dobro. Para sempre!", price = 199 },
	Luck = { id = 0, name = "🍀 Super Sorte", desc = "Sorte x2 em todos os ovos.", price = 249 },
	TripleHatch = { id = 0, name = "🥚 Ovo Triplo", desc = "Abra 3 ovos de uma vez!", price = 149 },
	AutoCollect = { id = 0, name = "🧲 Auto-Coletar", desc = "A renda vai direto pro bolso.", price = 99 },
	Vip = { id = 0, name = "👑 VIP", desc = "+5 vagas, tag VIP e renda +20%.", price = 299 },
}

Config.Products = {
	ServerLuck = { id = 0, name = "🍀 Sorte do Servidor", desc = "Sorte x2 para TODO o servidor por 15 min!", price = 49 },
	RainbowEgg = { id = 0, name = "🌈 Ovo Arco-Íris", desc = "Lendário garantido ou melhor!", price = 99 },
	Lock10 = { id = 0, name = "🔒 Cadeado 10 min", desc = "Sua base trancada por 10 minutos.", price = 25 },
	CoinsSmall = { id = 0, name = "💰 Saco de Moedas", desc = "Ganha 10 min da sua renda (mín. 5K).", price = 29 },
	CoinsBig = { id = 0, name = "💰 Cofre de Moedas", desc = "Ganha 1 hora da sua renda (mín. 50K).", price = 129 },
}
Config.ServerLuckDuration = 15 * 60

-- Em Studio, finge que você tem todos os passes (para testar).
Config.StudioOwnsAllPasses = true

-- ------------------------------------------------------------
-- Códigos (divulgue com YouTubers!)
-- type: coins | egg | luck (minutos)
-- ------------------------------------------------------------
Config.Codes = {
	LANCAMENTO = { type = "coins", amount = 2500 },
	CAOS = { type = "egg", egg = "brilhante", amount = 2 },
	SORTUDO = { type = "luck", minutes = 15 },
}

-- ------------------------------------------------------------
-- Recompensa diária (7 dias seguidos, depois recomeça)
-- ------------------------------------------------------------
Config.Daily = {
	{ type = "coins", amount = 500, label = "500 💰" },
	{ type = "coins", amount = 2000, label = "2K 💰" },
	{ type = "egg", egg = "brilhante", amount = 2, label = "2x Ovo Brilhante" },
	{ type = "coins", amount = 15000, label = "15K 💰" },
	{ type = "luck", minutes = 20, label = "Sorte x2 20min" },
	{ type = "egg", egg = "lava", amount = 2, label = "2x Ovo de Lava" },
	{ type = "egg", egg = "cosmico", amount = 1, label = "Ovo Cósmico!" },
}

-- ------------------------------------------------------------
-- Sons (troque por IDs da Toolbox se quiser: "rbxassetid://123")
-- ------------------------------------------------------------
Config.Sounds = {
	Click = "rbxasset://sounds/electronicpingshort.wav",
	Coin = "rbxasset://sounds/electronicpingshort.wav",
	Crack = "rbxasset://sounds/snap.wav",
	Reveal = "rbxasset://sounds/victory.wav",
	Whoosh = "rbxasset://sounds/swoosh.wav",
	Alarm = "rbxasset://sounds/button.wav",
}

-- ------------------------------------------------------------
-- Funções auxiliares
-- ------------------------------------------------------------
function Config.getEgg(id: string): EggDef?
	for _, egg in Config.Eggs do
		if egg.id == id then
			return egg
		end
	end
	return nil
end

function Config.creaturesOfRarity(rarity: string): { string }
	local list = {}
	for _, id in Config.CreatureOrder do
		if Config.Creatures[id].rarity == rarity then
			table.insert(list, id)
		end
	end
	return list
end

function Config.slotCost(slots: number): number
	return math.floor(Config.SlotBaseCost * Config.SlotCostGrowth ^ (slots - Config.StartSlots))
end

function Config.rebirthCost(rebirths: number): number
	return Config.RebirthBaseCost * Config.RebirthCostGrowth ^ rebirths
end

function Config.creatureIncome(id: string, mutation: string?): number
	local def = Config.Creatures[id]
	if not def then
		return 0
	end
	local mult = 1
	if mutation and Config.Mutations[mutation] then
		mult = Config.Mutations[mutation].mult
	end
	return def.income * mult
end

-- Chances efetivas de um ovo com sorte aplicada (sorte multiplica Épico+)
function Config.effectiveWeights(egg: EggDef, luck: number): { [string]: number }
	local out = {}
	local total = 0
	for rarity, w in egg.weights do
		local r = Config.Rarities[rarity]
		local ww = w
		if r and r.order >= 4 then
			ww = w * luck
		end
		out[rarity] = ww
		total += ww
	end
	for rarity, w in out do
		out[rarity] = w / total * 100
	end
	return out
end

return Config
