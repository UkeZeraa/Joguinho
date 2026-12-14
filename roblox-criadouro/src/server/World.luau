-- Gera o mapa inteiro por código: céu colorido, centro com ovos,
-- bases dos jogadores, pirulitos gigantes e placar.
local Lighting = game:GetService("Lighting")
local CollectionService = game:GetService("CollectionService")

local Shared = game:GetService("ReplicatedStorage").Shared
local Config = require(Shared.Config)
local Format = require(Shared.Format)
local CreatureModel = require(Shared.CreatureModel)

local World = {}

local PLOT_COUNT = 8
local PLOT_RADIUS = 160
local PLOT_SIZE = 72
local PAD_COLS = 6
local PAD_ROWS = 5

World.PlotSize = PLOT_SIZE

local PALETTE = {
	Color3.fromRGB(255, 92, 160), Color3.fromRGB(80, 200, 255), Color3.fromRGB(255, 200, 40),
	Color3.fromRGB(140, 100, 255), Color3.fromRGB(70, 230, 140), Color3.fromRGB(255, 130, 60),
	Color3.fromRGB(0, 230, 220), Color3.fromRGB(255, 80, 80),
}

local map = Instance.new("Folder")
map.Name = "Mapa"
map.Parent = workspace

local function part(props: { [string]: any }): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Material = Enum.Material.SmoothPlastic
	for k, v in props do
		(p :: any)[k] = v
	end
	if not props.Parent then
		p.Parent = map
	end
	return p
end

local VERTICAL = CFrame.Angles(0, 0, math.rad(90))

local function billboard(parent: Instance, size: UDim2, offset: Vector3, maxDistance: number?): BillboardGui
	local bb = Instance.new("BillboardGui")
	bb.Size = size
	bb.StudsOffsetWorldSpace = offset
	bb.AlwaysOnTop = false
	bb.LightInfluence = 0
	bb.MaxDistance = maxDistance or 250
	bb.Parent = parent
	return bb
end

local function label(parent: Instance, text: string, color: Color3, size: UDim2, pos: UDim2?): TextLabel
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = size
	t.Position = pos or UDim2.new()
	t.Font = Enum.Font.FredokaOne
	t.TextScaled = true
	t.Text = text
	t.TextColor3 = color
	t.TextStrokeTransparency = 0
	t.TextStrokeColor3 = Color3.new(0, 0, 0)
	t.Parent = parent
	return t
end

local function rainbowGradient(parent: Instance)
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0, Color3.fromRGB(255, 60, 60)),
		ColorSequenceKeypoint.new(0.2, Color3.fromRGB(255, 200, 0)),
		ColorSequenceKeypoint.new(0.4, Color3.fromRGB(60, 255, 90)),
		ColorSequenceKeypoint.new(0.6, Color3.fromRGB(0, 200, 255)),
		ColorSequenceKeypoint.new(0.8, Color3.fromRGB(170, 80, 255)),
		ColorSequenceKeypoint.new(1, Color3.fromRGB(255, 60, 200)),
	})
	g.Parent = parent
	CollectionService:AddTag(g, "SpinGradient")
	return g
end
World.rainbowGradient = rainbowGradient

-- ------------------------------------------------------------
local function setupLighting()
	Lighting.ClockTime = 14.5
	Lighting.Brightness = 3
	Lighting.Ambient = Color3.fromRGB(140, 130, 170)
	Lighting.OutdoorAmbient = Color3.fromRGB(190, 180, 220)
	Lighting.EnvironmentDiffuseScale = 0.6
	Lighting.EnvironmentSpecularScale = 0.8
	Lighting.GlobalShadows = true

	local atmo = Instance.new("Atmosphere")
	atmo.Density = 0.28
	atmo.Offset = 0.1
	atmo.Color = Color3.fromRGB(255, 210, 240)
	atmo.Decay = Color3.fromRGB(140, 180, 255)
	atmo.Glare = 0.4
	atmo.Haze = 1.2
	atmo.Parent = Lighting

	local bloom = Instance.new("BloomEffect")
	bloom.Intensity = 0.7
	bloom.Size = 28
	bloom.Threshold = 1.4
	bloom.Parent = Lighting

	local cc = Instance.new("ColorCorrectionEffect")
	cc.Name = "Clima"
	cc.Saturation = 0.3
	cc.Contrast = 0.08
	cc.Brightness = 0.03
	cc.Parent = Lighting

	local rays = Instance.new("SunRaysEffect")
	rays.Intensity = 0.06
	rays.Spread = 0.8
	rays.Parent = Lighting
end

-- ------------------------------------------------------------
local function buildGround()
	part({ Name = "Chao", Size = Vector3.new(1000, 2, 1000), Position = Vector3.new(0, -1, 0), Color = Color3.fromRGB(110, 225, 120), Material = Enum.Material.Grass })

	-- Centro em anéis de arco-íris
	local rings = {
		Color3.fromRGB(255, 70, 120), Color3.fromRGB(255, 170, 40), Color3.fromRGB(255, 235, 60),
		Color3.fromRGB(80, 230, 120), Color3.fromRGB(60, 180, 255), Color3.fromRGB(160, 100, 255),
	}
	for i, c in rings do
		local d = 110 - (i - 1) * 16
		part({ Name = "Anel", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.4 + i * 0.05, d, d), CFrame = CFrame.new(0, 0.2 + i * 0.05, 0) * VERTICAL, Color = c })
	end

	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Size = Vector3.new(14, 1, 14)
	spawn.Position = Vector3.new(0, 0.9, 0)
	spawn.Color = Color3.fromRGB(255, 255, 255)
	spawn.Material = Enum.Material.Neon
	spawn.Transparency = 0.3
	spawn.Duration = 0
	spawn.Neutral = true
	spawn.TopSurface = Enum.SurfaceType.Smooth
	spawn.Parent = map

	-- Título flutuante
	local titleAnchor = part({ Name = "Titulo", Size = Vector3.one, Position = Vector3.new(0, 40, 0), Transparency = 1, CanCollide = false })
	local bb = billboard(titleAnchor, UDim2.fromScale(70, 14), Vector3.zero, 600)
	local t = label(bb, Config.GameName, Color3.new(1, 1, 1), UDim2.fromScale(1, 1))
	rainbowGradient(t)

	-- Caminhos até as bases
	for i = 1, PLOT_COUNT do
		local a = (i - 1) / PLOT_COUNT * math.pi * 2
		local dir = Vector3.new(math.cos(a), 0, math.sin(a))
		local mid = dir * ((55 + PLOT_RADIUS - PLOT_SIZE / 2) / 2)
		local len = PLOT_RADIUS - PLOT_SIZE / 2 - 55
		part({ Name = "Caminho", Size = Vector3.new(12, 0.3, len), CFrame = CFrame.lookAt(mid + Vector3.new(0, 0.15, 0), mid + dir + Vector3.new(0, 0.15, 0)), Color = Color3.fromRGB(255, 240, 200), Material = Enum.Material.Pavement })
	end
end

-- ------------------------------------------------------------
local function lollipop(pos: Vector3, color: Color3, height: number)
	part({ Name = "Palito", Shape = Enum.PartType.Cylinder, Size = Vector3.new(height, 1.6, 1.6), CFrame = CFrame.new(pos + Vector3.new(0, height / 2, 0)) * VERTICAL, Color = Color3.new(1, 1, 1), CanCollide = true })
	local ball = part({ Name = "Pirulito", Shape = Enum.PartType.Ball, Size = Vector3.one * (height * 0.45), Position = pos + Vector3.new(0, height + height * 0.15, 0), Color = color, Material = Enum.Material.Neon })
	if math.random() < 0.3 then
		CollectionService:AddTag(ball, "Rainbow")
	end
end

local function cloud(pos: Vector3)
	for i = 1, 5 do
		part({ Name = "Nuvem", Shape = Enum.PartType.Ball, Size = Vector3.one * math.random(14, 26), Position = pos + Vector3.new(math.random(-18, 18), math.random(-4, 4), math.random(-10, 10)), Color = Color3.fromRGB(255, 240, 250), CanCollide = false, CastShadow = false })
	end
end

local function decorate()
	for i = 1, PLOT_COUNT do
		local a = (i - 0.5) / PLOT_COUNT * math.pi * 2
		local dir = Vector3.new(math.cos(a), 0, math.sin(a))
		lollipop(dir * (PLOT_RADIUS + 10), PALETTE[(i % #PALETTE) + 1], math.random(18, 28))
		lollipop(dir * 85, PALETTE[((i + 3) % #PALETTE) + 1], math.random(10, 16))
	end
	for i = 1, 14 do
		local a = math.random() * math.pi * 2
		local r = math.random(80, 380)
		cloud(Vector3.new(math.cos(a) * r, math.random(70, 120), math.sin(a) * r))
	end
end

-- ------------------------------------------------------------
-- Barracas de ovos
-- ------------------------------------------------------------
local function buildEggStands()
	local n = #Config.Eggs
	for i, egg in Config.Eggs do
		-- arco de frente para o spawn
		local a = math.rad(-75 + (i - 1) * (150 / (n - 1))) + math.pi / 2
		local pos = Vector3.new(math.cos(a) * 34, 0, math.sin(a) * 34)
		local color = PALETTE[(i - 1) % #PALETTE + 1]

		local pedestal = part({ Name = "Pedestal_" .. egg.id, Shape = Enum.PartType.Cylinder, Size = Vector3.new(3, 10, 10), CFrame = CFrame.new(pos + Vector3.new(0, 1.5, 0)) * VERTICAL, Color = color, Material = Enum.Material.SmoothPlastic })
		part({ Name = "Borda", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.4, 11, 11), CFrame = CFrame.new(pos + Vector3.new(0, 3.1, 0)) * VERTICAL, Color = Color3.new(1, 1, 1), Material = Enum.Material.Neon })

		local eggModel = CreatureModel.buildEgg(egg, 2.1, true)
		eggModel:PivotTo(CFrame.new(pos + Vector3.new(0, 8.5, 0)))
		eggModel.Parent = map
		CollectionService:AddTag(eggModel, "FloatSpin")
		eggModel:SetAttribute("BasePivot", eggModel:GetPivot())

		local bb = billboard(pedestal, UDim2.fromScale(14, 5), Vector3.new(0, 16, 0), 120)
		label(bb, egg.name, Color3.new(1, 1, 1), UDim2.fromScale(1, 0.55))
		local priceText = if egg.robux then "R$ ROBUX" else ("💰 " .. Format.num(egg.price))
		local price = label(bb, priceText, Color3.fromRGB(255, 230, 60), UDim2.fromScale(1, 0.45), UDim2.fromScale(0, 0.55))
		if egg.robux then
			rainbowGradient(price)
		end

		local open = Instance.new("ProximityPrompt")
		open.Name = "AbrirOvo"
		open.ActionText = "ABRIR"
		open.ObjectText = egg.name
		open.KeyboardKeyCode = Enum.KeyCode.E
		open.HoldDuration = 0
		open.MaxActivationDistance = 14
		open.RequiresLineOfSight = false
		open:SetAttribute("EggId", egg.id)
		open.Parent = pedestal

		local odds = Instance.new("ProximityPrompt")
		odds.Name = "VerChances"
		odds.ActionText = "Ver chances"
		odds.ObjectText = egg.name
		odds.KeyboardKeyCode = Enum.KeyCode.R
		odds.HoldDuration = 0
		odds.MaxActivationDistance = 14
		odds.RequiresLineOfSight = false
		odds.UIOffset = Vector2.new(0, 70)
		odds:SetAttribute("EggOdds", egg.id)
		odds.Parent = pedestal
	end
end

-- ------------------------------------------------------------
-- Placar (top 10 de renda total)
-- ------------------------------------------------------------
local function buildLeaderboard(): Frame
	local board = part({ Name = "Placar", Size = Vector3.new(26, 18, 1), CFrame = CFrame.lookAt(Vector3.new(0, 13, -40), Vector3.new(0, 13, 0)), Color = Color3.fromRGB(40, 20, 80) })
	part({ Name = "PlacarPe", Size = Vector3.new(2, 4, 2), Position = Vector3.new(-9, 2, -40), Color = Color3.fromRGB(40, 20, 80) })
	part({ Name = "PlacarPe", Size = Vector3.new(2, 4, 2), Position = Vector3.new(9, 2, -40), Color = Color3.fromRGB(40, 20, 80) })
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.PixelsPerStud = 30
	gui.LightInfluence = 0
	gui.Parent = board
	local title = label(gui, "🏆 MAIS RICOS DE TODOS 🏆", Color3.new(1, 1, 1), UDim2.fromScale(1, 0.14))
	rainbowGradient(title)
	local list = Instance.new("Frame")
	list.Name = "Lista"
	list.BackgroundTransparency = 1
	list.Position = UDim2.fromScale(0.04, 0.16)
	list.Size = UDim2.fromScale(0.92, 0.82)
	list.Parent = gui
	local layout = Instance.new("UIListLayout")
	layout.Padding = UDim.new(0.01, 0)
	layout.SortOrder = Enum.SortOrder.LayoutOrder
	layout.Parent = list
	return list
end

-- ------------------------------------------------------------
-- Bases
-- ------------------------------------------------------------
export type Plot = {
	index: number,
	cframe: CFrame,
	color: Color3,
	floor: Part,
	pads: { Part },
	collector: Part,
	collectorText: TextLabel,
	lockButton: Part,
	lockText: TextLabel,
	dome: Part,
	signName: TextLabel,
	signIncome: TextLabel,
	creatures: Folder,
	spawnCFrame: CFrame,
}

local function buildPlot(index: number): Plot
	local a = (index - 1) / PLOT_COUNT * math.pi * 2
	local center = Vector3.new(math.cos(a) * PLOT_RADIUS, 0, math.sin(a) * PLOT_RADIUS)
	local cf = CFrame.lookAt(center, Vector3.new(0, 0, 0)) -- frente (-Z) aponta para o centro
	local color = PALETTE[(index - 1) % #PALETTE + 1]
	local folder = Instance.new("Folder")
	folder.Name = "Base" .. index
	folder.Parent = map

	local function p(props)
		props.Parent = folder
		return part(props)
	end

	local floor = p({ Name = "Piso", Size = Vector3.new(PLOT_SIZE, 1, PLOT_SIZE), CFrame = cf * CFrame.new(0, 0.5, 0), Color = color:Lerp(Color3.new(1, 1, 1), 0.55) })
	-- listras neon nas bordas
	local half = PLOT_SIZE / 2
	for _, e in { { 0, -half, PLOT_SIZE, 1 }, { 0, half, PLOT_SIZE, 1 }, { -half, 0, 1, PLOT_SIZE }, { half, 0, 1, PLOT_SIZE } } do
		p({ Name = "Borda", Size = Vector3.new(e[3], 1.2, e[4]), CFrame = cf * CFrame.new(e[1], 0.6, e[2]), Color = color, Material = Enum.Material.Neon })
	end
	-- cerca (deixando a entrada da frente aberta)
	for _, e in { { 0, half, PLOT_SIZE, 1 }, { -half, 0, 1, PLOT_SIZE }, { half, 0, 1, PLOT_SIZE }, { -23, -half, 26, 1 }, { 23, -half, 26, 1 } } do
		p({ Name = "Cerca", Size = Vector3.new(e[3], 4, e[4]), CFrame = cf * CFrame.new(e[1], 3, e[2]), Color = color, Transparency = 0.25 })
	end

	local pads = {}
	for row = 0, PAD_ROWS - 1 do
		for col = 0, PAD_COLS - 1 do
			local x = -25 + col * 10
			local z = 30 - row * 10
			local pad = p({ Name = "Vaga", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.6, 7.5, 7.5), CFrame = cf * CFrame.new(x, 1.3, z) * VERTICAL, Color = Color3.new(1, 1, 1) })
			table.insert(pads, pad)
		end
	end

	local collector = p({ Name = "Coletor", Size = Vector3.new(10, 1, 8), CFrame = cf * CFrame.new(-15, 1.3, -26), Color = Color3.fromRGB(60, 255, 100), Material = Enum.Material.Neon })
	local cbb = billboard(collector, UDim2.fromScale(12, 5), Vector3.new(0, 5, 0), 150)
	label(cbb, "PISE PARA COLETAR", Color3.new(1, 1, 1), UDim2.fromScale(1, 0.4))
	local collectorText = label(cbb, "💰 0", Color3.fromRGB(255, 235, 60), UDim2.fromScale(1, 0.6), UDim2.fromScale(0, 0.4))

	local lockButton = p({ Name = "Cadeado", Size = Vector3.new(8, 1, 8), CFrame = cf * CFrame.new(15, 1.3, -26), Color = Color3.fromRGB(80, 170, 255), Material = Enum.Material.Neon })
	local lbb = billboard(lockButton, UDim2.fromScale(12, 4), Vector3.new(0, 4.5, 0), 150)
	local lockText = label(lbb, "🔒 TRANCAR BASE", Color3.new(1, 1, 1), UDim2.fromScale(1, 1))

	local dome = p({ Name = "Escudo", Size = Vector3.new(PLOT_SIZE + 2, 34, PLOT_SIZE + 2), CFrame = cf * CFrame.new(0, 17, 0), Color = Color3.fromRGB(90, 200, 255), Material = Enum.Material.ForceField, Transparency = 1, CanCollide = false, CanQuery = false, CanTouch = false, CastShadow = false })

	local signAnchor = p({ Name = "Placa", Size = Vector3.one, CFrame = cf * CFrame.new(0, 24, 10), Transparency = 1, CanCollide = false })
	local sbb = billboard(signAnchor, UDim2.fromScale(36, 9), Vector3.zero, 400)
	local signName = label(sbb, "BASE LIVRE", Color3.new(1, 1, 1), UDim2.fromScale(1, 0.6))
	local signIncome = label(sbb, "", Color3.fromRGB(255, 235, 60), UDim2.fromScale(1, 0.4), UDim2.fromScale(0, 0.6))

	local creatures = Instance.new("Folder")
	creatures.Name = "Criaturas"
	creatures.Parent = folder

	return {
		index = index,
		cframe = cf,
		color = color,
		floor = floor,
		pads = pads,
		collector = collector,
		collectorText = collectorText,
		lockButton = lockButton,
		lockText = lockText,
		dome = dome,
		signName = signName,
		signIncome = signIncome,
		creatures = creatures,
		spawnCFrame = cf * CFrame.new(0, 4, -30) * CFrame.Angles(0, math.pi, 0),
	}
end

function World.build(): { plots: { Plot }, leaderboard: Frame }
	setupLighting()
	buildGround()
	decorate()
	buildEggStands()
	local leaderboard = buildLeaderboard()
	local plots = {}
	for i = 1, PLOT_COUNT do
		plots[i] = buildPlot(i)
	end
	return { plots = plots, leaderboard = leaderboard }
end

World.label = label
World.billboard = billboard

return World
