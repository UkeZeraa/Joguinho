-- Efeitos do mundo (só no cliente): arco-íris piscando, criaturas
-- balançando, ovos girando, moedas girando, cor do céu nos eventos,
-- números subindo e quais botões de interação cada um vê.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local CollectionService = game:GetService("CollectionService")
local Lighting = game:GetService("Lighting")

local Config = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Config"))
local Kit = require(script.Parent.Kit)

local Effects = {}

local player = Players.LocalPlayer
local camera = workspace.CurrentCamera

-- ------------------------------------------------------------
-- Quem vê "Vender"/"Desbloquear" (só o dono) e "ROUBAR" (os outros)
-- ------------------------------------------------------------
local function setupPrompt(prompt: Instance, mine: boolean)
	if not prompt:IsA("ProximityPrompt") then
		return
	end
	local function apply()
		local isMine = prompt:GetAttribute("OwnerId") == player.UserId
		prompt.Enabled = if mine then isMine else not isMine
	end
	apply()
	prompt:GetAttributeChangedSignal("OwnerId"):Connect(apply)
end

local function watchTag(tag: string, fn: (Instance) -> ())
	for _, inst in CollectionService:GetTagged(tag) do
		task.spawn(fn, inst)
	end
	CollectionService:GetInstanceAddedSignal(tag):Connect(fn)
end

-- ------------------------------------------------------------
-- Números subindo no mundo
-- ------------------------------------------------------------
function Effects.floatText(pos: Vector3, text: string, color: Color3)
	local anchor = Instance.new("Part")
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.CanTouch = false
	anchor.Transparency = 1
	anchor.Size = Vector3.one * 0.2
	anchor.Position = pos
	anchor.Parent = workspace
	local bb = Kit.new("BillboardGui", { Size = UDim2.fromScale(10, 3), AlwaysOnTop = true, LightInfluence = 0, Parent = anchor })
	local t = Kit.text(bb, text, UDim2.fromScale(1, 1), nil, color)
	Kit.popIn(t)
	Kit.tween(bb, 1.4, { StudsOffsetWorldSpace = Vector3.new(0, 6, 0) })
	task.delay(0.8, function()
		Kit.tween(t, 0.6, { TextTransparency = 1 })
		local stroke = t:FindFirstChildOfClass("UIStroke")
		if stroke then
			Kit.tween(stroke, 0.6, { Transparency = 1 })
		end
	end)
	task.delay(1.5, function()
		anchor:Destroy()
	end)
end

-- ------------------------------------------------------------
-- Clima: cor do mundo + partículas em volta da câmera
-- ------------------------------------------------------------
local weatherPart: Part
local weatherEmitter: ParticleEmitter

local function applyWeather()
	local key = workspace:GetAttribute("Weather")
	local cc = Lighting:FindFirstChild("Clima") :: ColorCorrectionEffect?
	local def = if key and key ~= "" then Config.Weathers[key] else nil
	if cc then
		Kit.tween(cc, 2, { TintColor = if def then def.tint else Color3.new(1, 1, 1), Saturation = if def then 0.5 else 0.3 })
	end
	if def then
		weatherEmitter.Color = ColorSequence.new(def.tint, Color3.new(1, 1, 1))
		weatherEmitter.Enabled = true
		if key == "lua_arcoiris" then
			Kit.tween(Lighting, 2, { ClockTime = 0.2 })
		else
			Kit.tween(Lighting, 2, { ClockTime = 14.5 })
		end
	else
		weatherEmitter.Enabled = false
		Kit.tween(Lighting, 2, { ClockTime = 14.5 })
	end
end

local function setupWeather()
	weatherPart = Instance.new("Part")
	weatherPart.Name = "ClimaLocal"
	weatherPart.Anchored = true
	weatherPart.CanCollide = false
	weatherPart.CanQuery = false
	weatherPart.CanTouch = false
	weatherPart.Transparency = 1
	weatherPart.Size = Vector3.new(120, 1, 120)
	weatherPart.Parent = workspace
	weatherEmitter = Instance.new("ParticleEmitter")
	weatherEmitter.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	weatherEmitter.Rate = 80
	weatherEmitter.Lifetime = NumberRange.new(4, 6)
	weatherEmitter.Speed = NumberRange.new(10, 16)
	weatherEmitter.EmissionDirection = Enum.NormalId.Bottom
	weatherEmitter.LightEmission = 1
	weatherEmitter.Size = NumberSequence.new(0.8)
	weatherEmitter.Enabled = false
	weatherEmitter.Parent = weatherPart
	workspace:GetAttributeChangedSignal("Weather"):Connect(applyWeather)
	applyWeather()
end

-- ------------------------------------------------------------
function Effects.init()
	watchTag("OwnerPrompt", function(p)
		setupPrompt(p, true)
	end)
	watchTag("StealPrompt", function(p)
		setupPrompt(p, false)
	end)
	setupWeather()

	local phase: { [Instance]: number } = {}
	local acc = 0
	RunService.RenderStepped:Connect(function(dt)
		local t = os.clock()
		acc += dt
		local camPos = camera.CFrame.Position
		weatherPart.Position = camPos + Vector3.new(0, 40, 0)

		-- gradientes de arco-íris girando
		for _, g in CollectionService:GetTagged("SpinGradient") do
			(g :: UIGradient).Rotation = (t * 120) % 360
		end

		if acc < 1 / 30 then
			return
		end
		acc = 0

		-- peças arco-íris
		for _, p in CollectionService:GetTagged("Rainbow") do
			if p:IsA("BasePart") then
				local off = phase[p]
				if not off then
					off = math.random()
					phase[p] = off
				end
				p.Color = Color3.fromHSV((t * 0.35 + off) % 1, 0.75, 1)
			end
		end

		-- criaturas pulando de felicidade
		for _, m in CollectionService:GetTagged("Creature") do
			local base = m:GetAttribute("BasePivot")
			if base and m:IsA("Model") and (base.Position - camPos).Magnitude < 160 then
				local off = phase[m]
				if not off then
					off = math.random() * 10
					phase[m] = off
				end
				local bounce = math.abs(math.sin(t * 3 + off)) * 0.8
				local squish = math.sin(t * 1.3 + off) * 0.25
				m:PivotTo(base * CFrame.new(0, bounce, 0) * CFrame.Angles(0, squish, 0))
			end
		end

		-- ovos dos pedestais girando
		for _, m in CollectionService:GetTagged("FloatSpin") do
			local base = m:GetAttribute("BasePivot")
			if base and m:IsA("Model") then
				m:PivotTo(base * CFrame.new(0, math.sin(t * 2) * 0.8, 0) * CFrame.Angles(0, t * 1.2, math.sin(t * 3) * 0.08))
			end
		end

		-- moedas da chuva girando
		local coins = workspace:FindFirstChild("Moedas")
		if coins then
			for _, c in coins:GetChildren() do
				if c:IsA("BasePart") then
					c.CFrame = CFrame.new(c.Position) * CFrame.Angles(0, 0.15, 0) * c.CFrame.Rotation
				end
			end
		end
	end)

	-- limpa memória de quem saiu
	CollectionService:GetInstanceRemovedSignal("Creature"):Connect(function(m)
		phase[m] = nil
	end)
	CollectionService:GetInstanceRemovedSignal("Rainbow"):Connect(function(p)
		phase[p] = nil
	end)
end

return Effects
