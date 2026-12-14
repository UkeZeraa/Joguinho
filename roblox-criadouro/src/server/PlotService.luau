-- Bases dos jogadores: dono, criaturas nas vagas, coletor, placa.
local Players = game:GetService("Players")
local CollectionService = game:GetService("CollectionService")

local Shared = game:GetService("ReplicatedStorage").Shared
local Config = require(Shared.Config)
local Format = require(Shared.Format)
local CreatureModel = require(Shared.CreatureModel)

local DataService = require(script.Parent.DataService)

local PlotService = {}

local ctx: any
local plots: { any } = {}
local owners: { [any]: Player } = {} -- plot -> player
local plotOf: { [Player]: any } = {}
local touchDebounce: { [Player]: number } = {}

local EMPTY_PAD = Color3.fromRGB(255, 255, 255)
local LOCKED_PAD = Color3.fromRGB(70, 70, 90)

function PlotService.init(context, worldPlots)
	ctx = context
	plots = worldPlots
	for _, plot in plots do
		plot.collector.Touched:Connect(function(hit)
			local player = Players:GetPlayerFromCharacter(hit.Parent)
			if player and owners[plot] == player then
				local now = os.clock()
				if (touchDebounce[player] or 0) < now then
					touchDebounce[player] = now + 0.6
					ctx.Economy.collect(player)
				end
			end
		end)
		plot.lockButton.Touched:Connect(function(hit)
			local player = Players:GetPlayerFromCharacter(hit.Parent)
			if player and owners[plot] == player then
				ctx.Steal.lock(player, Config.LockDuration, false)
			end
		end)
	end
end

function PlotService.getPlot(player: Player)
	return plotOf[player]
end

function PlotService.ownerOf(plot): Player?
	return owners[plot]
end

function PlotService.allPlots()
	return plots
end

function PlotService.maxSlots(player: Player): number
	local profile = DataService.get(player)
	if not profile then
		return Config.StartSlots
	end
	local extra = if ctx.Shop.owns(player, "Vip") then Config.VipExtraSlots else 0
	return math.min(profile.slots + extra, #plots[1].pads)
end

function PlotService.assign(player: Player)
	for _, plot in plots do
		if not owners[plot] then
			owners[plot] = player
			plotOf[player] = plot
			plot.signName.Text = "🏠 Base de " .. player.DisplayName
			player:SetAttribute("Home", plot.spawnCFrame)
			return plot
		end
	end
	return nil
end

function PlotService.release(player: Player)
	local plot = plotOf[player]
	if not plot then
		return
	end
	owners[plot] = nil
	plotOf[player] = nil
	plot.creatures:ClearAllChildren()
	plot.signName.Text = "BASE LIVRE"
	plot.signIncome.Text = ""
	plot.collectorText.Text = "💰 0"
	plot.dome.Transparency = 1
	plot.lockText.Text = "🔒 TRANCAR BASE"
	for _, pad in plot.pads do
		pad.Color = EMPTY_PAD
		pad.Material = Enum.Material.SmoothPlastic
		pad.Transparency = 0
		for _, c in pad:GetChildren() do
			if c:IsA("ProximityPrompt") or c:IsA("BillboardGui") then
				c:Destroy()
			end
		end
	end
end

function PlotService.teleportHome(player: Player)
	local plot = plotOf[player]
	local char = player.Character
	if plot and char then
		char:PivotTo(plot.spawnCFrame)
	end
end

local function makePrompt(parent: Instance, name: string, action: string, object: string, key: Enum.KeyCode, hold: number, tag: string, ownerId: number): ProximityPrompt
	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = name
	prompt.ActionText = action
	prompt.ObjectText = object
	prompt.KeyboardKeyCode = key
	prompt.HoldDuration = hold
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	prompt:SetAttribute("OwnerId", ownerId)
	CollectionService:AddTag(prompt, tag)
	prompt.Parent = parent
	return prompt
end

local function billboardFor(model: Model, id: string, mut: string?)
	local def = Config.Creatures[id]
	local rarity = Config.Rarities[def.rarity]
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromScale(9, 3.4)
	bb.StudsOffsetWorldSpace = Vector3.new(0, rarity.scale * 0.5 + 2.6, 0)
	bb.MaxDistance = 90
	bb.LightInfluence = 0
	bb.Parent = model.PrimaryPart

	local function line(text: string, color: Color3, y: number, h: number)
		local t = Instance.new("TextLabel")
		t.BackgroundTransparency = 1
		t.Size = UDim2.fromScale(1, h)
		t.Position = UDim2.fromScale(0, y)
		t.Font = Enum.Font.FredokaOne
		t.TextScaled = true
		t.Text = text
		t.TextColor3 = color
		t.TextStrokeTransparency = 0
		t.Parent = bb
		return t
	end

	local y = 0
	if mut then
		local m = line(Config.Mutations[mut].label, Config.Mutations[mut].color, 0, 0.25)
		if mut == "ArcoIris" then
			ctx.World.rainbowGradient(m)
		end
		y = 0.25
	end
	line(def.name, Color3.new(1, 1, 1), y, 0.32)
	local r = line(string.upper(def.rarity), rarity.color, y + 0.32, 0.22)
	if rarity.rainbow then
		ctx.World.rainbowGradient(r)
	end
	line("💰 " .. Format.num(Config.creatureIncome(id, mut)) .. "/s", Color3.fromRGB(255, 235, 60), y + 0.54, 0.22)
end

-- Desenha de novo todas as criaturas da base do jogador
function PlotService.render(player: Player)
	local plot = plotOf[player]
	local profile = DataService.get(player)
	if not plot or not profile then
		return
	end
	plot.creatures:ClearAllChildren()
	local hidden = ctx.Steal.hiddenUids(player)
	local maxSlots = PlotService.maxSlots(player)

	for i, pad in plot.pads do
		for _, c in pad:GetChildren() do
			if c:IsA("ProximityPrompt") or c:IsA("BillboardGui") then
				c:Destroy()
			end
		end
		if i <= maxSlots then
			pad.Color = EMPTY_PAD
			pad.Material = Enum.Material.SmoothPlastic
			pad.Transparency = 0
		elseif i == maxSlots + 1 and profile.slots < Config.MaxSlots then
			pad.Color = Color3.fromRGB(255, 220, 60)
			pad.Material = Enum.Material.Neon
			pad.Transparency = 0.3
			local cost = Config.slotCost(profile.slots)
			local prompt = makePrompt(pad, "Desbloquear", "Desbloquear vaga", "💰 " .. Format.num(cost), Enum.KeyCode.E, 0.3, "OwnerPrompt", player.UserId)
			prompt.Triggered:Connect(function(who)
				if who == player then
					ctx.Economy.upgradeSlot(player)
				end
			end)
		else
			pad.Color = LOCKED_PAD
			pad.Material = Enum.Material.SmoothPlastic
			pad.Transparency = 0.5
		end
	end

	for i, c in profile.creatures do
		local pad = plot.pads[i]
		if not pad then
			break
		end
		local def = Config.Creatures[c.id]
		local rarity = Config.Rarities[def.rarity]
		pad.Color = if c.mut then Config.Mutations[c.mut].color else rarity.color
		pad.Material = Enum.Material.Neon
		if hidden[c.uid] then
			continue
		end
		local model = CreatureModel.build(c.id, c.mut, true)
		-- olhando para a entrada da base
		local cf = CFrame.new(pad.Position + Vector3.new(0, rarity.scale * 0.5 + 0.9, 0)) * plot.cframe.Rotation
		model:PivotTo(cf)
		model:SetAttribute("BasePivot", cf)
		model:SetAttribute("Uid", c.uid)
		model:SetAttribute("OwnerId", player.UserId)
		CollectionService:AddTag(model, "Creature")
		billboardFor(model, c.id, c.mut)

		local body = model.PrimaryPart :: BasePart
		local sellValue = Config.creatureIncome(c.id, c.mut) * Config.SellSeconds
		local sell = makePrompt(body, "Vender", "Vender", "💰 " .. Format.num(sellValue), Enum.KeyCode.F, 0.6, "OwnerPrompt", player.UserId)
		local uid = c.uid
		sell.Triggered:Connect(function(who)
			if who == player then
				ctx.Economy.sell(player, uid)
			end
		end)
		local steal = makePrompt(body, "Roubar", "ROUBAR!", def.name, Enum.KeyCode.E, Config.StealHoldTime, "StealPrompt", player.UserId)
		steal.Triggered:Connect(function(who)
			if who ~= player then
				ctx.Steal.start(who, player, uid)
			end
		end)
		model.Parent = plot.creatures
	end
	PlotService.refreshSign(player)
end

function PlotService.refreshSign(player: Player)
	local plot = plotOf[player]
	if not plot then
		return
	end
	local income = player:GetAttribute("Income") or 0
	local rebirths = player:GetAttribute("Rebirths") or 0
	local vip = if ctx.Shop.owns(player, "Vip") then "👑 " else ""
	plot.signName.Text = vip .. "🏠 Base de " .. player.DisplayName .. (if rebirths > 0 then "  ♻️" .. rebirths else "")
	plot.signIncome.Text = "💰 " .. Format.num(income) .. "/s"
end

function PlotService.setBankText(player: Player, amount: number)
	local plot = plotOf[player]
	if plot then
		plot.collectorText.Text = "💰 " .. Format.num(amount)
	end
end

-- posição XZ dentro da base?
function PlotService.isInside(plot, pos: Vector3): boolean
	local localPos = plot.cframe:PointToObjectSpace(pos)
	local half = ctx.World.PlotSize / 2 + 2
	return math.abs(localPos.X) <= half and math.abs(localPos.Z) <= half and localPos.Y < 40
end

-- encontra a criatura desenhada (para efeitos)
function PlotService.findModel(player: Player, uid: string): Model?
	local plot = plotOf[player]
	if not plot then
		return nil
	end
	for _, m in plot.creatures:GetChildren() do
		if m:GetAttribute("Uid") == uid then
			return m :: Model
		end
	end
	return nil
end

return PlotService
