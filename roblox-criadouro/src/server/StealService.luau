-- Roubo de criaturas: segura E na criatura de outro jogador, carrega
-- na cabeça e leva até a SUA base. Se o dono encostar em você, ela volta!
local Players = game:GetService("Players")

local Shared = game:GetService("ReplicatedStorage").Shared
local Config = require(Shared.Config)
local Format = require(Shared.Format)
local CreatureModel = require(Shared.CreatureModel)

local Remotes = require(script.Parent.Remotes)

local Steal = {}

local ctx: any
local EMPTY = table.freeze({})

type StealState = {
	victim: Player,
	uid: string,
	id: string,
	mut: string?,
	model: Model,
	started: number,
	conn: RBXScriptConnection?,
}

local steals: { [Player]: StealState } = {}
local hidden: { [Player]: { [string]: boolean } } = {}
local lockUntil: { [Player]: number } = {}
local lockReady: { [Player]: number } = {}
local shieldUntil: { [Player]: number } = {}

function Steal.hiddenUids(player: Player): { [string]: boolean }
	return hidden[player] or EMPTY :: any
end

function Steal.isProtected(player: Player): (boolean, string?)
	local now = os.clock()
	if (lockUntil[player] or 0) > now then
		return true, "🔒 Essa base está TRANCADA!"
	end
	if (shieldUntil[player] or 0) > now then
		return true, "🛡️ Esse jogador acabou de entrar e está protegido!"
	end
	return false, nil
end

local function rootOf(player: Player): BasePart?
	local char = player.Character
	if not char then
		return nil
	end
	local hum = char:FindFirstChildOfClass("Humanoid")
	if not hum or hum.Health <= 0 then
		return nil
	end
	return char:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function setSpeed(player: Player, speed: number)
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	if hum then
		hum.WalkSpeed = speed
	end
end

local function finish(thief: Player)
	local s = steals[thief]
	if not s then
		return nil
	end
	steals[thief] = nil
	if s.conn then
		s.conn:Disconnect()
	end
	if s.model then
		s.model:Destroy()
	end
	if hidden[s.victim] then
		hidden[s.victim][s.uid] = nil
	end
	setSpeed(thief, Config.NormalWalkSpeed)
	return s
end

local function fail(thief: Player, thiefMsg: string?, victimMsg: string?)
	local s = finish(thief)
	if not s then
		return
	end
	if s.victim.Parent then
		ctx.Plots.render(s.victim)
		ctx.Economy.refresh(s.victim)
		if victimMsg then
			ctx.Economy.notify(s.victim, victimMsg, Color3.fromRGB(90, 255, 140))
		end
	end
	if thiefMsg and thief.Parent then
		ctx.Economy.notify(thief, thiefMsg, Color3.fromRGB(255, 90, 90))
	end
end

local function succeed(thief: Player)
	local s = steals[thief]
	if not s then
		return
	end
	if ctx.Economy.freeSlots(thief) <= 0 then
		fail(thief, "Sua base está cheia! A criatura fugiu de volta 😭", nil)
		return
	end
	finish(thief)
	local c = ctx.Economy.removeCreature(s.victim, s.uid)
	if not c then
		return
	end
	ctx.Economy.addCreature(thief, c.id, c.mut)
	local def = Config.Creatures[c.id]
	ctx.Plots.render(s.victim)
	ctx.Economy.refresh(s.victim)
	ctx.Plots.render(thief)
	ctx.Economy.refresh(thief)
	Remotes.Stolen:FireClient(s.victim, "😭 " .. thief.DisplayName .. " ROUBOU seu " .. def.name .. "!")
	ctx.Economy.notify(thief, "😈 ROUBO CONCLUÍDO! " .. def.name .. " agora é seu!", Color3.fromRGB(90, 255, 140))
	if Config.Rarities[def.rarity].order >= 4 or c.mut then
		Remotes.Announce:FireAllClients("😈 " .. thief.DisplayName .. " ROUBOU o " .. def.name .. " de " .. s.victim.DisplayName .. "!", def.rarity, false)
	end
end

function Steal.start(thief: Player, victim: Player, uid: string)
	if thief == victim or steals[thief] or not ctx.Plots.getPlot(thief) then
		return
	end
	local root = rootOf(thief)
	if not root then
		return
	end
	local protected, why = Steal.isProtected(victim)
	if protected then
		ctx.Economy.notify(thief, why :: string, Color3.fromRGB(120, 190, 255))
		return
	end
	if ctx.Economy.freeSlots(thief) <= 0 then
		ctx.Economy.notify(thief, "Sua base está cheia! Libere uma vaga antes de roubar.", Color3.fromRGB(255, 90, 90))
		return
	end
	local c = ctx.Economy.findCreature(victim, uid)
	if not c or Steal.hiddenUids(victim)[uid] then
		return
	end
	-- só uma pessoa rouba a mesma criatura
	hidden[victim] = hidden[victim] or {}
	hidden[victim][uid] = true

	local char = thief.Character :: Model
	local head = char:FindFirstChild("Head") :: BasePart? or root
	local model = CreatureModel.build(c.id, c.mut, false)
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") then
			d.Massless = true
		end
	end
	local scale = Config.Rarities[Config.Creatures[c.id].rarity].scale
	model:PivotTo(head.CFrame * CFrame.new(0, scale * 0.5 + 1.2, 0))
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = head
	weld.Part1 = model.PrimaryPart
	weld.Parent = model.PrimaryPart
	model.Parent = char

	local state: StealState = {
		victim = victim,
		uid = uid,
		id = c.id,
		mut = c.mut,
		model = model,
		started = os.clock(),
		conn = nil,
	}
	local hum = char:FindFirstChildOfClass("Humanoid")
	if hum then
		state.conn = hum.Died:Connect(function()
			fail(thief, "Você caiu! A criatura voltou pra casa.", "A criatura voltou pra sua base! 🎉")
		end)
	end
	steals[thief] = state
	setSpeed(thief, Config.ThiefWalkSpeed)

	ctx.Plots.render(victim)
	ctx.Economy.refresh(victim)
	local def = Config.Creatures[c.id]
	Remotes.Stolen:FireClient(victim, "🚨 " .. thief.DisplayName .. " ESTÁ ROUBANDO SEU " .. string.upper(def.name) .. "! CORRA E ENCOSTE NELE!")
	ctx.Economy.notify(thief, "😈 Leve até a SUA base! (" .. Config.StealTimeout .. "s)", Color3.fromRGB(255, 200, 60))
end

-- ------------------------------------------------------------
-- Cadeado
-- ------------------------------------------------------------
function Steal.lock(player: Player, duration: number, paid: boolean)
	local now = os.clock()
	if not paid then
		if (lockUntil[player] or 0) > now then
			return
		end
		if (lockReady[player] or 0) > now then
			ctx.Economy.notify(player, "⏳ Cadeado recarregando: " .. Format.time(lockReady[player] - now), Color3.fromRGB(255, 200, 60))
			return
		end
		lockUntil[player] = now + duration
		lockReady[player] = now + duration + Config.LockCooldown
	else
		lockUntil[player] = math.max(now, lockUntil[player] or 0) + duration
	end
	ctx.Economy.notify(player, "🔒 Base trancada por " .. Format.time(lockUntil[player] - now) .. "!", Color3.fromRGB(120, 190, 255))
end

Remotes.LockBase.OnServerInvoke = function(player: Player)
	Steal.lock(player, Config.LockDuration, false)
	return true
end

function Steal.onJoin(player: Player)
	shieldUntil[player] = os.clock() + Config.NewPlayerShield
end

function Steal.cancelFor(player: Player)
	if steals[player] then
		fail(player, nil, "O ladrão fugiu do jogo! Sua criatura voltou 🎉")
	end
	for thief, s in steals do
		if s.victim == player then
			fail(thief, "O dono saiu do jogo, a criatura sumiu 😅", nil)
		end
	end
	hidden[player] = nil
	lockUntil[player] = nil
	lockReady[player] = nil
	shieldUntil[player] = nil
end

-- loop: dono pegou o ladrão? ladrão chegou em casa? tempo acabou?
local function tick()
	local now = os.clock()
	for thief, s in steals do
		local root = rootOf(thief)
		if not root then
			fail(thief, "A criatura escapou!", "A criatura voltou pra sua base! 🎉")
			continue
		end
		if now - s.started > Config.StealTimeout then
			fail(thief, "⏰ Demorou demais! A criatura voltou.", "⏰ O ladrão demorou e sua criatura voltou! 🎉")
			continue
		end
		local victimRoot = rootOf(s.victim)
		if victimRoot and (victimRoot.Position - root.Position).Magnitude <= Config.StealCatchDistance then
			-- empurrão no ladrão
			local away = (root.Position - victimRoot.Position)
			away = Vector3.new(away.X, 0, away.Z)
			if away.Magnitude > 0.01 then
				root.AssemblyLinearVelocity = away.Unit * 90 + Vector3.new(0, 45, 0)
			end
			fail(thief, "💥 O DONO TE PEGOU!", "💥 VOCÊ PEGOU O LADRÃO! Criatura recuperada!")
			continue
		end
		local home = ctx.Plots.getPlot(thief)
		if home and ctx.Plots.isInside(home, root.Position) then
			succeed(thief)
		end
	end

	-- textos dos cadeados
	for _, player in Players:GetPlayers() do
		local plot = ctx.Plots.getPlot(player)
		if plot then
			local lu = lockUntil[player] or 0
			local lr = lockReady[player] or 0
			local su = shieldUntil[player] or 0
			if lu > now then
				plot.lockText.Text = "🔒 TRANCADA " .. Format.time(lu - now)
				plot.dome.Transparency = 0
			elseif su > now then
				plot.lockText.Text = "🛡️ PROTEGIDA " .. Format.time(su - now)
				plot.dome.Transparency = 0
			elseif lr > now then
				plot.lockText.Text = "⏳ " .. Format.time(lr - now)
				plot.dome.Transparency = 1
			else
				plot.lockText.Text = "🔒 TRANCAR BASE"
				plot.dome.Transparency = 1
			end
			player:SetAttribute("LockedFor", math.ceil(math.max(0, lu - now, su - now)))
			player:SetAttribute("LockReadyIn", math.ceil(math.max(0, lr - now)))
		end
	end
end

function Steal.init(context)
	ctx = context
	task.spawn(function()
		while true do
			task.wait(0.15)
			local ok, err = pcall(tick)
			if not ok then
				warn("[Roubo]", err)
			end
		end
	end)
end

return Steal
