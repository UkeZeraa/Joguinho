-- Moedas, renda, ovos, vender, vagas, rebirth, diário e códigos.
local Players = game:GetService("Players")
local MessagingService = game:GetService("MessagingService")

local Shared = game:GetService("ReplicatedStorage").Shared
local Config = require(Shared.Config)
local Format = require(Shared.Format)

local DataService = require(script.Parent.DataService)
local Remotes = require(script.Parent.Remotes)

local Economy = {}

local ctx: any
local lastHatch: { [Player]: number } = {}
local DAY = 24 * 60 * 60

local function notify(player: Player, text: string, color: Color3?)
	Remotes.Notify:FireClient(player, text, color)
end
Economy.notify = notify

-- ------------------------------------------------------------
-- Estado básico
-- ------------------------------------------------------------
function Economy.setCoins(player: Player, value: number)
	local profile = DataService.get(player)
	if not profile then
		return
	end
	profile.coins = math.max(0, value)
	player:SetAttribute("Coins", profile.coins)
	local ls = player:FindFirstChild("leaderstats")
	if ls then
		(ls :: any)["💰 Moedas"].Value = Format.num(profile.coins)
	end
end

function Economy.addCoins(player: Player, amount: number)
	local profile = DataService.get(player)
	if not profile or amount <= 0 then
		return
	end
	profile.totalEarned += amount
	Economy.setCoins(player, profile.coins + amount)
end

function Economy.luck(player: Player): number
	local profile = DataService.get(player)
	local luck = 1
	if ctx.Shop.owns(player, "Luck") then
		luck *= 2
	end
	if profile and profile.luckUntil > os.time() then
		luck *= 2
	end
	luck *= ctx.Weather.luckMultiplier()
	return luck
end

function Economy.multiplier(player: Player): number
	local profile = DataService.get(player)
	if not profile then
		return 1
	end
	local indexCount = 0
	for _ in profile.index do
		indexCount += 1
	end
	local mult = (1 + profile.rebirths * Config.RebirthBonus) * (1 + indexCount * Config.IndexBonusPerCreature)
	if ctx.Shop.owns(player, "DoubleCoins") then
		mult *= 2
	end
	if ctx.Shop.owns(player, "Vip") then
		mult *= 1.2
	end
	return mult
end

-- Renda por segundo (sem o evento Frenesi, que é aplicado no tick)
function Economy.recalc(player: Player)
	local profile = DataService.get(player)
	if not profile then
		return
	end
	local hidden = ctx.Steal.hiddenUids(player)
	local base = 0
	for _, c in profile.creatures do
		if not hidden[c.uid] then
			base += Config.creatureIncome(c.id, c.mut)
		end
	end
	local income = base * Economy.multiplier(player)
	player:SetAttribute("Income", income)
	player:SetAttribute("Luck", Economy.luck(player))
	ctx.Plots.refreshSign(player)
end

function Economy.sync(player: Player)
	local profile = DataService.get(player)
	if not profile then
		return
	end
	local index = {}
	for id in profile.index do
		table.insert(index, id)
	end
	local now = os.time()
	local canClaim = now - profile.daily.last >= DAY
	local passes = {}
	for key in Config.GamePasses do
		passes[key] = ctx.Shop.owns(player, key)
	end
	Remotes.Sync:FireClient(player, {
		slots = ctx.Plots.maxSlots(player),
		used = #profile.creatures,
		baseSlots = profile.slots,
		slotCost = Config.slotCost(profile.slots),
		maxBaseSlots = Config.MaxSlots,
		rebirths = profile.rebirths,
		rebirthCost = Config.rebirthCost(profile.rebirths),
		multiplier = Economy.multiplier(player),
		index = index,
		freeEggs = profile.freeEggs,
		daily = {
			day = (profile.daily.day % #Config.Daily) + 1,
			canClaim = canClaim,
			nextIn = math.max(0, DAY - (now - profile.daily.last)),
		},
		passes = passes,
		luckUntil = profile.luckUntil,
		eggsOpened = profile.eggsOpened,
	})
end

function Economy.refresh(player: Player)
	Economy.recalc(player)
	Economy.sync(player)
end

-- ------------------------------------------------------------
-- Criaturas
-- ------------------------------------------------------------
function Economy.freeSlots(player: Player): number
	local profile = DataService.get(player)
	if not profile then
		return 0
	end
	return ctx.Plots.maxSlots(player) - #profile.creatures
end

function Economy.addCreature(player: Player, id: string, mut: string?, uid: string?): boolean
	local profile = DataService.get(player)
	if not profile or Economy.freeSlots(player) <= 0 then
		return false
	end
	table.insert(profile.creatures, { uid = uid or DataService.newUid(), id = id, mut = mut })
	profile.index[id] = true
	return true
end

function Economy.removeCreature(player: Player, uid: string)
	local profile = DataService.get(player)
	if not profile then
		return nil
	end
	for i, c in profile.creatures do
		if c.uid == uid then
			return table.remove(profile.creatures, i)
		end
	end
	return nil
end

function Economy.findCreature(player: Player, uid: string)
	local profile = DataService.get(player)
	if not profile then
		return nil
	end
	for _, c in profile.creatures do
		if c.uid == uid then
			return c
		end
	end
	return nil
end

function Economy.sell(player: Player, uid: string)
	if ctx.Steal.hiddenUids(player)[uid] then
		return
	end
	local c = Economy.removeCreature(player, uid)
	if not c then
		return
	end
	local value = Config.creatureIncome(c.id, c.mut) * Config.SellSeconds * Economy.multiplier(player)
	Economy.addCoins(player, value)
	notify(player, "Vendeu " .. Config.Creatures[c.id].name .. " por 💰 " .. Format.num(value), Color3.fromRGB(255, 220, 60))
	ctx.Plots.render(player)
	Economy.refresh(player)
end

-- ------------------------------------------------------------
-- Anúncios
-- ------------------------------------------------------------
function Economy.announceHatch(player: Player, id: string, mut: string?)
	local def = Config.Creatures[id]
	local rarity = Config.Rarities[def.rarity]
	local mutOrder = if mut then (if mut == "ArcoIris" then 3 elseif mut == "Neon" then 2 else 1) else 0
	if not rarity.announce and mutOrder < 2 then
		return
	end
	local name = (if mut then Config.Mutations[mut].label .. " " else "") .. string.upper(def.name)
	local text = "🔥 " .. player.DisplayName .. " tirou " .. name .. " (" .. string.upper(def.rarity) .. ")!"
	Remotes.Announce:FireAllClients(text, def.rarity, rarity.order >= 6 or mutOrder >= 3)
	if rarity.order >= 7 or mut == "ArcoIris" then
		task.spawn(function()
			pcall(function()
				MessagingService:PublishAsync("CriadouroGlobal", "🌍 [OUTRO SERVIDOR] " .. text)
			end)
		end)
	end
end

-- ------------------------------------------------------------
-- Ovos
-- ------------------------------------------------------------
local function pick(weights: { [string]: number }): string
	local total = 0
	for _, w in weights do
		total += w
	end
	local roll = math.random() * total
	-- percorre na ordem de raridade para ser determinístico
	for _, rarity in Config.RarityOrder do
		local w = weights[rarity]
		if w then
			roll -= w
			if roll <= 0 then
				return rarity
			end
		end
	end
	return Config.RarityOrder[1]
end

local function rollMutation(luck: number): string?
	local boost = math.sqrt(luck)
	local weatherMut = ctx.Weather.currentMutation()
	for _, key in Config.MutationOrder do
		local chance = Config.Mutations[key].chance * boost
		if weatherMut == key then
			chance *= 4
		end
		if math.random() < chance then
			return key
		end
	end
	return nil
end

function Economy.rollEgg(player: Player, egg): (string, string?)
	local luck = Economy.luck(player)
	local weights = Config.effectiveWeights(egg, luck)
	local rarity = pick(weights)
	local list = Config.creaturesOfRarity(rarity)
	local id = list[math.random(1, #list)]
	return id, rollMutation(luck)
end

-- Abre "count" ovos. free=true quando vem de Robux/recompensa.
function Economy.openEggs(player: Player, eggId: string, count: number, free: boolean): (boolean, any)
	local profile = DataService.get(player)
	local egg = Config.getEgg(eggId)
	if not profile or not egg then
		return false, "Ovo inválido"
	end
	count = math.clamp(math.floor(count), 1, 3)
	local slots = Economy.freeSlots(player)
	if slots <= 0 then
		return false, "Base cheia! Venda criaturas ou desbloqueie vagas 🔓"
	end
	count = math.min(count, slots)

	if not free then
		local freeCount = profile.freeEggs[eggId] or 0
		if freeCount > 0 then
			local use = math.min(freeCount, count)
			profile.freeEggs[eggId] = freeCount - use
			if profile.freeEggs[eggId] <= 0 then
				profile.freeEggs[eggId] = nil
			end
			count = use
		elseif egg.robux then
			ctx.Shop.promptProduct(player, "RainbowEgg")
			return false, nil
		else
			local affordable = math.floor(profile.coins / egg.price)
			if affordable <= 0 then
				return false, "Moedas insuficientes! Faltam 💰 " .. Format.num(egg.price - profile.coins)
			end
			count = math.min(count, affordable)
			Economy.setCoins(player, profile.coins - egg.price * count)
		end
	end

	local results = {}
	for _ = 1, count do
		local id, mut = Economy.rollEgg(player, egg)
		local isNew = not profile.index[id]
		Economy.addCreature(player, id, mut)
		profile.eggsOpened += 1
		table.insert(results, { id = id, mut = mut, new = isNew })
	end
	ctx.Plots.render(player)
	Economy.refresh(player)
	Remotes.Hatched:FireClient(player, eggId, results)
	-- anúncio depois da animação, para não estragar a surpresa
	task.delay(2.6, function()
		for _, r in results do
			Economy.announceHatch(player, r.id, r.mut)
		end
	end)
	return true, results
end

Remotes.BuyEgg.OnServerInvoke = function(player: Player, eggId: any, count: any)
	if type(eggId) ~= "string" or type(count) ~= "number" then
		return false, "?"
	end
	local now = os.clock()
	if (lastHatch[player] or 0) > now then
		return false, nil
	end
	lastHatch[player] = now + Config.HatchCooldown
	if count > 1 and not ctx.Shop.owns(player, "TripleHatch") then
		count = 1
	end
	return Economy.openEggs(player, eggId, count, false)
end

function Economy.giveFreeEgg(player: Player, eggId: string, amount: number)
	local profile = DataService.get(player)
	if not profile then
		return
	end
	profile.freeEggs[eggId] = (profile.freeEggs[eggId] or 0) + amount
	Economy.sync(player)
end

-- ------------------------------------------------------------
-- Coletar
-- ------------------------------------------------------------
function Economy.collect(player: Player)
	local profile = DataService.get(player)
	if not profile or profile.bank < 1 then
		return
	end
	local amount = profile.bank
	profile.bank = 0
	player:SetAttribute("Bank", 0)
	ctx.Plots.setBankText(player, 0)
	Economy.addCoins(player, amount)
	local plot = ctx.Plots.getPlot(player)
	if plot then
		Remotes.FloatText:FireClient(player, plot.collector.Position + Vector3.new(0, 4, 0), "+💰 " .. Format.num(amount), Color3.fromRGB(255, 235, 60), true)
	end
end

-- tick de renda: 1x por segundo
task.spawn(function()
	while true do
		task.wait(1)
		if not ctx then
			continue
		end
		local frenzy = ctx.Weather.incomeMultiplier()
		for player, profile in DataService.all() do
			if player.Parent then
				local income = (player:GetAttribute("Income") or 0) * frenzy
				if income > 0 then
					if ctx.Shop.owns(player, "AutoCollect") then
						Economy.addCoins(player, income)
					else
						profile.bank += income
						player:SetAttribute("Bank", profile.bank)
						ctx.Plots.setBankText(player, profile.bank)
					end
				end
			end
		end
	end
end)

-- ------------------------------------------------------------
-- Vagas e Rebirth
-- ------------------------------------------------------------
function Economy.upgradeSlot(player: Player): (boolean, string?)
	local profile = DataService.get(player)
	if not profile then
		return false, nil
	end
	if profile.slots >= Config.MaxSlots then
		return false, "Vagas no máximo!"
	end
	local cost = Config.slotCost(profile.slots)
	if profile.coins < cost then
		notify(player, "Faltam 💰 " .. Format.num(cost - profile.coins) .. " para a vaga", Color3.fromRGB(255, 90, 90))
		return false, "Moedas insuficientes"
	end
	Economy.setCoins(player, profile.coins - cost)
	profile.slots += 1
	notify(player, "🔓 Nova vaga desbloqueada!", Color3.fromRGB(90, 255, 140))
	ctx.Plots.render(player)
	Economy.refresh(player)
	return true, nil
end
Remotes.UpgradeSlot.OnServerInvoke = function(player)
	return Economy.upgradeSlot(player)
end

Remotes.Rebirth.OnServerInvoke = function(player: Player)
	local profile = DataService.get(player)
	if not profile then
		return false, nil
	end
	local cost = Config.rebirthCost(profile.rebirths)
	if profile.coins < cost then
		return false, "Precisa de 💰 " .. Format.num(cost)
	end
	if next(ctx.Steal.hiddenUids(player)) then
		return false, "Recupere sua criatura roubada primeiro!"
	end
	local kept = {}
	for _, c in profile.creatures do
		if Config.Rarities[Config.Creatures[c.id].rarity].order >= Config.RebirthKeepRarity then
			table.insert(kept, c)
		end
	end
	profile.creatures = kept
	profile.rebirths += 1
	profile.slots = Config.StartSlots
	profile.bank = 0
	player:SetAttribute("Bank", 0)
	player:SetAttribute("Rebirths", profile.rebirths)
	local ls = player:FindFirstChild("leaderstats")
	if ls then
		(ls :: any)["♻️ Rebirths"].Value = profile.rebirths
	end
	Economy.setCoins(player, Config.StartCoins * (profile.rebirths + 1))
	ctx.Plots.render(player)
	Economy.refresh(player)
	Remotes.Announce:FireAllClients("♻️ " .. player.DisplayName .. " fez REBIRTH " .. profile.rebirths .. "!", "Lendário", false)
	return true, nil
end

-- ------------------------------------------------------------
-- Recompensas
-- ------------------------------------------------------------
local function giveReward(player: Player, reward): string
	local profile = DataService.get(player)
	if not profile then
		return ""
	end
	if reward.type == "coins" then
		local amount = reward.amount * (1 + profile.rebirths)
		Economy.addCoins(player, amount)
		return "💰 " .. Format.num(amount)
	elseif reward.type == "egg" then
		Economy.giveFreeEgg(player, reward.egg, reward.amount)
		local egg = Config.getEgg(reward.egg)
		return reward.amount .. "x " .. (if egg then egg.name else "Ovo") .. " grátis"
	elseif reward.type == "luck" then
		profile.luckUntil = math.max(profile.luckUntil, os.time()) + reward.minutes * 60
		Economy.recalc(player)
		return "🍀 Sorte x2 por " .. reward.minutes .. " min"
	end
	return ""
end
Economy.giveReward = giveReward

Remotes.ClaimDaily.OnServerInvoke = function(player: Player)
	local profile = DataService.get(player)
	if not profile then
		return false, nil
	end
	local now = os.time()
	if now - profile.daily.last < DAY then
		return false, "Volte em " .. Format.time(DAY - (now - profile.daily.last))
	end
	-- perdeu a sequência se ficou mais de 2 dias sem pegar
	if profile.daily.last > 0 and now - profile.daily.last > 2 * DAY then
		profile.daily.day = 0
	end
	local dayIndex = (profile.daily.day % #Config.Daily) + 1
	local text = giveReward(player, Config.Daily[dayIndex])
	profile.daily.day += 1
	profile.daily.last = now
	Economy.sync(player)
	return true, "Dia " .. dayIndex .. ": " .. text
end

Remotes.RedeemCode.OnServerInvoke = function(player: Player, code: any)
	local profile = DataService.get(player)
	if not profile or type(code) ~= "string" then
		return false, nil
	end
	code = string.upper((code:gsub("%s", "")))
	local reward = Config.Codes[code]
	if not reward then
		return false, "Código inválido 😢"
	end
	if profile.codes[code] then
		return false, "Você já usou esse código!"
	end
	profile.codes[code] = true
	return true, giveReward(player, reward)
end

-- ------------------------------------------------------------
-- Entrada / saída
-- ------------------------------------------------------------
function Economy.onJoin(player: Player)
	local profile = DataService.get(player)
	if not profile then
		return
	end
	local ls = Instance.new("Folder")
	ls.Name = "leaderstats"
	local coins = Instance.new("StringValue")
	coins.Name = "💰 Moedas"
	coins.Parent = ls
	local reb = Instance.new("IntValue")
	reb.Name = "♻️ Rebirths"
	reb.Value = profile.rebirths
	reb.Parent = ls
	ls.Parent = player

	player:SetAttribute("Rebirths", profile.rebirths)
	player:SetAttribute("Bank", profile.bank)
	Economy.setCoins(player, profile.coins)
	Economy.recalc(player)

	-- ganhos offline
	if profile.lastOnline > 0 then
		local away = math.min(os.time() - profile.lastOnline, Config.OfflineMaxSeconds)
		local earned = away * (player:GetAttribute("Income") or 0) * Config.OfflineRate
		if away > 60 and earned >= 1 then
			profile.bank += earned
			player:SetAttribute("Bank", profile.bank)
			task.delay(3, function()
				Remotes.Popup:FireClient(player, "BEM-VINDO DE VOLTA!", "Suas criaturas fizeram 💰 " .. Format.num(earned) .. " enquanto você estava fora!\nPise no coletor verde para pegar!")
			end)
		end
	end
	ctx.Plots.setBankText(player, profile.bank)
	Economy.sync(player)
end

function Economy.init(context)
	ctx = context
	task.spawn(function()
		pcall(function()
			MessagingService:SubscribeAsync("CriadouroGlobal", function(msg)
				Remotes.Announce:FireAllClients(tostring(msg.Data), "Secreto", true)
			end)
		end)
	end)
	Players.PlayerRemoving:Connect(function(player)
		lastHatch[player] = nil
	end)
end

return Economy
