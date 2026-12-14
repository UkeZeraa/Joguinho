-- Eventos de clima automáticos + Sorte do Servidor + comandos de admin.
local Players = game:GetService("Players")
local TextChatService = game:GetService("TextChatService")

local Shared = game:GetService("ReplicatedStorage").Shared
local Config = require(Shared.Config)
local Format = require(Shared.Format)

local DataService = require(script.Parent.DataService)
local Remotes = require(script.Parent.Remotes)

local Weather = {}

local ctx: any
local current: string? = nil
local endsAt = 0
local serverLuckUntil = 0
local coinFolder: Folder

function Weather.current(): string?
	return current
end

function Weather.currentMutation(): string?
	if current then
		return Config.Weathers[current].mutation
	end
	return nil
end

function Weather.luckMultiplier(): number
	local mult = 1
	if current and Config.Weathers[current].luck then
		mult *= Config.Weathers[current].luck
	end
	if serverLuckUntil > os.time() then
		mult *= 2
	end
	return mult
end

function Weather.incomeMultiplier(): number
	if current and Config.Weathers[current].income then
		return Config.Weathers[current].income
	end
	return 1
end

local function refreshAll()
	for _, p in Players:GetPlayers() do
		if DataService.get(p) then
			ctx.Economy.recalc(p)
		end
	end
end

function Weather.addServerLuck(buyer: Player, seconds: number)
	serverLuckUntil = math.max(serverLuckUntil, os.time()) + seconds
	workspace:SetAttribute("ServerLuckUntil", serverLuckUntil)
	Remotes.Announce:FireAllClients("🍀 " .. buyer.DisplayName .. " deu SORTE x2 PARA O SERVIDOR INTEIRO! (" .. Format.time(serverLuckUntil - os.time()) .. ")", "Mítico", true)
	refreshAll()
end

-- ------------------------------------------------------------
-- Chuva de moedas
-- ------------------------------------------------------------
local function spawnCoin()
	local a = math.random() * math.pi * 2
	local r = math.random(10, 200)
	local coin = Instance.new("Part")
	coin.Name = "Moeda"
	coin.Shape = Enum.PartType.Cylinder
	coin.Size = Vector3.new(0.5, 3.2, 3.2)
	coin.Color = Color3.fromRGB(255, 205, 40)
	coin.Material = Enum.Material.Neon
	coin.Anchored = true
	coin.CanCollide = false
	coin.CFrame = CFrame.new(math.cos(a) * r, 3.5, math.sin(a) * r) * CFrame.Angles(0, math.random() * 6, 0)
	coin:SetAttribute("Spin", true)
	local taken = false
	coin.Touched:Connect(function(hit)
		if taken then
			return
		end
		local player = Players:GetPlayerFromCharacter(hit.Parent)
		if not player then
			return
		end
		taken = true
		local amount = math.max(50, (player:GetAttribute("Income") or 0) * 8)
		ctx.Economy.addCoins(player, amount)
		Remotes.FloatText:FireClient(player, coin.Position, "+💰 " .. Format.num(amount), Color3.fromRGB(255, 235, 60), false)
		coin:Destroy()
	end)
	coin.Parent = coinFolder
	game:GetService("Debris"):AddItem(coin, 25)
end

-- ------------------------------------------------------------
-- Iniciar / terminar evento
-- ------------------------------------------------------------
function Weather.start(key: string, duration: number?)
	local def = Config.Weathers[key]
	if not def then
		return false
	end
	current = key
	endsAt = os.time() + (duration or Config.WeatherDuration)
	workspace:SetAttribute("Weather", key)
	workspace:SetAttribute("WeatherEnds", endsAt)
	Remotes.Announce:FireAllClients(def.name .. " — " .. def.desc, "Lendário", true)
	refreshAll()
	return true
end

local function stop()
	current = nil
	workspace:SetAttribute("Weather", "")
	coinFolder:ClearAllChildren()
	refreshAll()
end

local function pickWeather(): string
	local total = 0
	for _, w in Config.Weathers do
		total += w.weight
	end
	local roll = math.random() * total
	for key, w in Config.Weathers do
		roll -= w.weight
		if roll <= 0 then
			return key
		end
	end
	return "chuva_ouro"
end

-- Durante eventos de mutação, criaturas nas bases podem mutar!
local function mutateTick(mutation: string)
	for _, player in Players:GetPlayers() do
		local profile = DataService.get(player)
		if not profile then
			continue
		end
		local changed = false
		local hidden = ctx.Steal.hiddenUids(player)
		for _, c in profile.creatures do
			if not hidden[c.uid] and (c.mut == nil or Config.Mutations[c.mut].mult < Config.Mutations[mutation].mult) then
				if math.random() < Config.WeatherMutateChance then
					c.mut = mutation
					changed = true
					local def = Config.Creatures[c.id]
					ctx.Economy.notify(player, "✨ Seu " .. def.name .. " virou " .. Config.Mutations[mutation].label .. "!", Config.Mutations[mutation].color)
					ctx.Economy.announceHatch(player, c.id, mutation)
				end
			end
		end
		if changed then
			ctx.Plots.render(player)
			ctx.Economy.refresh(player)
		end
	end
end

-- ------------------------------------------------------------
-- Comandos de admin no chat: /evento <nome>  e  /sorte
-- ------------------------------------------------------------
local function isAdmin(userId: number): boolean
	return table.find(Config.Admins, userId) ~= nil or game.CreatorId == userId
end

local function setupCommands()
	local commands = Instance.new("Folder")
	commands.Name = "ComandosCriadouro"
	commands.Parent = TextChatService

	local evento = Instance.new("TextChatCommand")
	evento.Name = "Evento"
	evento.PrimaryAlias = "/evento"
	evento.Parent = commands
	evento.Triggered:Connect(function(source, text)
		if not isAdmin(source.UserId) then
			return
		end
		local key = string.match(text, "^%S+%s+(%S+)")
		if key and Config.Weathers[key] then
			Weather.start(key, Config.WeatherDuration)
		else
			local names = {}
			for k in Config.Weathers do
				table.insert(names, k)
			end
			local player = Players:GetPlayerByUserId(source.UserId)
			if player then
				ctx.Economy.notify(player, "Eventos: " .. table.concat(names, ", "), nil)
			end
		end
	end)

	local sorte = Instance.new("TextChatCommand")
	sorte.Name = "SorteAdmin"
	sorte.PrimaryAlias = "/sorte"
	sorte.Parent = commands
	sorte.Triggered:Connect(function(source)
		local player = Players:GetPlayerByUserId(source.UserId)
		if player and isAdmin(source.UserId) then
			Weather.addServerLuck(player, 10 * 60)
		end
	end)
end

function Weather.init(context)
	ctx = context
	coinFolder = Instance.new("Folder")
	coinFolder.Name = "Moedas"
	coinFolder.Parent = workspace
	workspace:SetAttribute("Weather", "")
	workspace:SetAttribute("ServerLuckUntil", 0)
	pcall(setupCommands)

	task.spawn(function()
		local nextEvent = os.time() + Config.WeatherInterval
		local lastMutate = 0
		local wasLucky = false
		while true do
			task.wait(1)
			local now = os.time()
			if current then
				local def = Config.Weathers[current]
				if def.mutation and now - lastMutate >= Config.WeatherMutateEvery then
					lastMutate = now
					pcall(mutateTick, def.mutation)
				end
				if current == "chuva_moedas" then
					for _ = 1, 4 do
						spawnCoin()
					end
				end
				if now >= endsAt then
					stop()
					nextEvent = now + Config.WeatherInterval
				end
			elseif now >= nextEvent and #Players:GetPlayers() > 0 then
				Weather.start(pickWeather())
			end
			-- avisa quando a Sorte do Servidor acaba
			local lucky = serverLuckUntil > now
			if wasLucky and not lucky then
				refreshAll()
			end
			wasLucky = lucky
		end
	end)
end

return Weather
