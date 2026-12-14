-- Salva e carrega o progresso dos jogadores (DataStore).
-- Em Studio, ative: Game Settings > Security > Enable Studio Access to API Services.
local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local DataService = {}

local STORE_NAME = "CriadouroCaotico_v1"
local store: DataStore? = nil
do
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(STORE_NAME)
	end)
	if ok then
		store = result
	else
		warn("[Dados] DataStore indisponível, progresso NÃO será salvo:", result)
	end
end

export type Creature = { uid: string, id: string, mut: string? }
export type Profile = {
	coins: number,
	bank: number,
	totalEarned: number,
	rebirths: number,
	slots: number,
	creatures: { Creature },
	index: { [string]: boolean },
	freeEggs: { [string]: number },
	codes: { [string]: boolean },
	daily: { day: number, last: number },
	luckUntil: number,
	eggsOpened: number,
	lastOnline: number,
	receipts: { string },
}

local profiles: { [Player]: Profile } = {}
local loaded: { [Player]: boolean } = {}

local function defaults(): Profile
	return {
		coins = Config.StartCoins,
		bank = 0,
		totalEarned = 0,
		rebirths = 0,
		slots = Config.StartSlots,
		creatures = {},
		index = {},
		freeEggs = {},
		codes = {},
		daily = { day = 0, last = 0 },
		luckUntil = 0,
		eggsOpened = 0,
		lastOnline = 0,
		receipts = {},
	}
end

local function reconcile(data: any): Profile
	local base = defaults()
	if type(data) ~= "table" then
		return base
	end
	for k, v in pairs(base) do
		if data[k] == nil then
			data[k] = v
		end
	end
	-- remove criaturas que não existem mais na config
	local clean = {}
	for _, c in data.creatures do
		if type(c) == "table" and Config.Creatures[c.id] then
			if not c.uid then
				c.uid = HttpService:GenerateGUID(false)
			end
			if c.mut == "" then
				c.mut = nil
			end
			table.insert(clean, c)
		end
	end
	data.creatures = clean
	return data
end

local function key(player: Player): string
	return "p_" .. player.UserId
end

function DataService.load(player: Player): Profile
	local data = nil
	local success = store == nil
	if store then
		for attempt = 1, 3 do
			local ok, result = pcall(function()
				return store:GetAsync(key(player))
			end)
			if ok then
				data = result
				success = true
				break
			end
			warn("[Dados] falha ao carregar", player.Name, result)
			task.wait(attempt)
		end
	end
	local profile = reconcile(data)
	profiles[player] = profile
	-- se não conseguiu ler, NUNCA salva por cima (protege o progresso antigo)
	loaded[player] = success
	if not success and game:GetService("RunService"):IsStudio() then
		warn("[Dados] Studio sem acesso à API: jogando SEM salvar. Ative em Game Settings > Security.")
	elseif not success then
		task.defer(function()
			player:Kick("Não conseguimos carregar seu progresso. Entre de novo em alguns segundos!")
		end)
	end
	return profile
end

function DataService.get(player: Player): Profile?
	return profiles[player]
end

function DataService.save(player: Player)
	local profile = profiles[player]
	if not profile or not store or not loaded[player] then
		return
	end
	profile.lastOnline = os.time()
	local ok, err = pcall(function()
		store:UpdateAsync(key(player), function()
			return profile
		end)
	end)
	if not ok then
		warn("[Dados] falha ao salvar", player.Name, err)
	end
end

function DataService.release(player: Player)
	DataService.save(player)
	profiles[player] = nil
	loaded[player] = nil
end

function DataService.newUid(): string
	return HttpService:GenerateGUID(false)
end

function DataService.all(): { [Player]: Profile }
	return profiles
end

-- salvamento automático
task.spawn(function()
	while true do
		task.wait(90)
		for _, player in Players:GetPlayers() do
			task.spawn(DataService.save, player)
		end
	end
end)

return DataService
