-- Monta as criaturas e os ovos usando só peças (Parts), sem precisar
-- de malhas da Toolbox. Usado pelo servidor (bases) e pelo cliente
-- (animação de chocar o ovo).
local CollectionService = game:GetService("CollectionService")

local Config = require(script.Parent.Config)

local CreatureModel = {}

local GOLD = Color3.fromRGB(255, 205, 40)
local WHITE = Color3.fromRGB(255, 255, 255)
local BLACK = Color3.fromRGB(20, 20, 25)
local PINK = Color3.fromRGB(255, 130, 170)

local function makePart(parent: Instance, name: string, shape: Enum.PartType?, size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Name = name
	if shape then
		p.Shape = shape
	end
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.CanCollide = false
	p.CanTouch = false
	p.Anchored = false
	p.Massless = true
	p.CastShadow = false
	p.Parent = parent
	return p
end

local function weldTo(root: BasePart, part: BasePart)
	local w = Instance.new("WeldConstraint")
	w.Part0 = root
	w.Part1 = part
	w.Parent = part
end

local VERTICAL = CFrame.Angles(0, 0, math.rad(90)) -- cilindro em pé

local function sparkle(parent: BasePart, color: Color3, rate: number)
	local pe = Instance.new("ParticleEmitter")
	pe.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	pe.Color = ColorSequence.new(color)
	pe.LightEmission = 1
	pe.Rate = rate
	pe.Lifetime = NumberRange.new(0.8, 1.4)
	pe.Speed = NumberRange.new(1.5, 3)
	pe.SpreadAngle = Vector2.new(180, 180)
	pe.Size = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 0.5),
		NumberSequenceKeypoint.new(1, 0),
	})
	pe.Parent = parent
end

-- Cria o modelo da criatura com o "corpo" (Body) na origem.
-- anchored=true para ficar parada na base; false para ser carregada.
function CreatureModel.build(id: string, mutation: string?, anchored: boolean?): Model
	local def = Config.Creatures[id]
	local rarity = Config.Rarities[def.rarity]
	local s = rarity.scale

	local model = Instance.new("Model")
	model.Name = def.name

	local bodyColor = def.body
	local accentColor = def.accent
	local bodyMaterial = Enum.Material.SmoothPlastic
	local accentMaterial = Enum.Material.SmoothPlastic
	local rainbow = rarity.rainbow == true

	if mutation == "Dourado" then
		bodyColor = GOLD
		accentColor = Color3.fromRGB(255, 240, 150)
		bodyMaterial = Enum.Material.Metal
		accentMaterial = Enum.Material.Metal
	elseif mutation == "Neon" then
		bodyMaterial = Enum.Material.Neon
		accentMaterial = Enum.Material.Neon
	elseif mutation == "ArcoIris" then
		bodyMaterial = Enum.Material.Neon
		rainbow = true
	end

	local body = makePart(model, "Body", Enum.PartType.Ball, Vector3.new(s, s, s), CFrame.new(), bodyColor, bodyMaterial)
	body.Massless = false
	if mutation == "Dourado" then
		body.Reflectance = 0.25
	end
	if rainbow then
		CollectionService:AddTag(body, "Rainbow")
	end
	model.PrimaryPart = body

	local function add(name: string, shape: Enum.PartType?, size: Vector3, offset: CFrame, color: Color3, material: Enum.Material?): Part
		local p = makePart(model, name, shape, size, body.CFrame * offset, color, material)
		weldTo(body, p)
		return p
	end

	-- Olhos grandes e fofos (frente = -Z)
	for _, side in { -1, 1 } do
		add("Eye", Enum.PartType.Ball, Vector3.one * s * 0.3, CFrame.new(side * s * 0.19, s * 0.12, -s * 0.38), WHITE)
		add("Pupil", Enum.PartType.Ball, Vector3.one * s * 0.15, CFrame.new(side * s * 0.19, s * 0.12, -s * 0.52), BLACK)
		add("Shine", Enum.PartType.Ball, Vector3.one * s * 0.05, CFrame.new(side * s * 0.16, s * 0.16, -s * 0.59), WHITE, Enum.Material.Neon)
		add("Cheek", Enum.PartType.Ball, Vector3.one * s * 0.13, CFrame.new(side * s * 0.3, -s * 0.05, -s * 0.38), PINK)
		add("Foot", Enum.PartType.Ball, Vector3.one * s * 0.3, CFrame.new(side * s * 0.22, -s * 0.44, -s * 0.06), accentColor, accentMaterial)
	end
	add("Mouth", nil, Vector3.new(s * 0.26, s * 0.06, s * 0.06), CFrame.new(0, -s * 0.12, -s * 0.48), BLACK)

	local extra = def.extra
	if extra == "orelhas" then
		for _, side in { -1, 1 } do
			add("Ear", Enum.PartType.Ball, Vector3.one * s * 0.32, CFrame.new(side * s * 0.3, s * 0.42, 0), accentColor, accentMaterial)
		end
	elseif extra == "chapeu" then
		add("HatBrim", Enum.PartType.Cylinder, Vector3.new(s * 0.06, s * 0.85, s * 0.85), CFrame.new(0, s * 0.42, 0) * VERTICAL, accentColor, accentMaterial)
		add("HatTop", Enum.PartType.Cylinder, Vector3.new(s * 0.4, s * 0.55, s * 0.55), CFrame.new(0, s * 0.62, 0) * VERTICAL, accentColor, accentMaterial)
	elseif extra == "antena" then
		add("Antenna", Enum.PartType.Cylinder, Vector3.new(s * 0.5, s * 0.06, s * 0.06), CFrame.new(0, s * 0.65, 0) * VERTICAL, BLACK)
		local tip = add("AntennaTip", Enum.PartType.Ball, Vector3.one * s * 0.2, CFrame.new(0, s * 0.92, 0), accentColor, Enum.Material.Neon)
		tip.Name = "AntennaTip"
	elseif extra == "chifre" then
		for i = 0, 3 do
			local d = s * (0.22 - i * 0.05)
			add("Horn", Enum.PartType.Cylinder, Vector3.new(s * 0.14, d, d), CFrame.new(0, s * (0.48 + i * 0.13), -s * (0.08 + i * 0.03)) * VERTICAL, accentColor, Enum.Material.Neon)
		end
	elseif extra == "coroa" then
		add("CrownBase", Enum.PartType.Cylinder, Vector3.new(s * 0.12, s * 0.6, s * 0.6), CFrame.new(0, s * 0.48, 0) * VERTICAL, GOLD, Enum.Material.Metal)
		for i = 0, 5 do
			local a = math.rad(i * 60)
			add("CrownTip", nil, Vector3.new(s * 0.1, s * 0.22, s * 0.1), CFrame.new(math.cos(a) * s * 0.26, s * 0.62, math.sin(a) * s * 0.26), GOLD, Enum.Material.Metal)
		end
		add("CrownGem", Enum.PartType.Ball, Vector3.one * s * 0.14, CFrame.new(0, s * 0.5, -s * 0.3), accentColor, Enum.Material.Neon)
	elseif extra == "aleta" then
		local fin = Instance.new("WedgePart")
		fin.Name = "Fin"
		fin.Size = Vector3.new(s * 0.1, s * 0.5, s * 0.55)
		fin.CFrame = body.CFrame * CFrame.new(0, s * 0.62, s * 0.08) * CFrame.Angles(0, math.rad(180), 0)
		fin.Color = accentColor
		fin.Material = accentMaterial
		fin.CanCollide = false
		fin.CanTouch = false
		fin.Massless = true
		fin.CastShadow = false
		fin.Parent = model
		weldTo(body, fin)
	elseif extra == "asas" then
		for _, side in { -1, 1 } do
			add("Wing", nil, Vector3.new(s * 0.08, s * 0.45, s * 0.65), CFrame.new(side * s * 0.56, s * 0.08, s * 0.1) * CFrame.Angles(0, 0, math.rad(-side * 28)), accentColor, accentMaterial)
		end
	elseif extra == "topete" then
		add("Tuft", Enum.PartType.Ball, Vector3.one * s * 0.25, CFrame.new(0, s * 0.5, -s * 0.05), accentColor, accentMaterial)
		add("Tuft", Enum.PartType.Ball, Vector3.one * s * 0.18, CFrame.new(-s * 0.13, s * 0.48, 0.05), accentColor, accentMaterial)
		add("Tuft", Enum.PartType.Ball, Vector3.one * s * 0.18, CFrame.new(s * 0.13, s * 0.48, 0.05), accentColor, accentMaterial)
	end

	-- Brilho para raros e mutados
	if rarity.order >= 5 or mutation then
		local color = if mutation then Config.Mutations[mutation].color else rarity.color
		sparkle(body, color, if rarity.order >= 6 then 12 else 6)
	end
	if mutation == "Neon" or mutation == "ArcoIris" or rarity.order >= 6 then
		local light = Instance.new("PointLight")
		light.Color = if mutation then Config.Mutations[mutation].color else rarity.color
		light.Range = s * 3
		light.Brightness = 2
		light.Parent = body
	end

	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") then
			d.Anchored = false
		end
	end
	body.Anchored = anchored == true

	model:SetAttribute("CreatureId", id)
	model:SetAttribute("Mutation", mutation or "")
	return model
end

-- Ovo (elipse feita com SpecialMesh) com pintinhas
local SPOTS = {
	Vector3.new(0.45, 0.2, -0.3), Vector3.new(-0.4, -0.1, -0.35), Vector3.new(0.1, 0.5, -0.4),
	Vector3.new(-0.2, -0.45, -0.4), Vector3.new(0.48, -0.3, 0.1), Vector3.new(-0.5, 0.25, 0.1),
	Vector3.new(0.2, 0.1, 0.48), Vector3.new(-0.15, -0.25, 0.48),
}

function CreatureModel.buildEgg(egg: Config.EggDef, scale: number?, anchored: boolean?): Model
	local k = scale or 1
	local model = Instance.new("Model")
	model.Name = egg.name
	local size = Vector3.new(2.6, 3.4, 2.6) * k
	local shell = makePart(model, "Shell", nil, size, CFrame.new(), egg.color, if egg.robux then Enum.Material.Neon else Enum.Material.SmoothPlastic)
	shell.Massless = false
	local mesh = Instance.new("SpecialMesh")
	mesh.MeshType = Enum.MeshType.Sphere
	mesh.Parent = shell
	if egg.robux then
		CollectionService:AddTag(shell, "Rainbow")
	end
	model.PrimaryPart = shell
	for _, v in SPOTS do
		local spot = makePart(model, "Spot", Enum.PartType.Ball, Vector3.one * 0.55 * k, CFrame.new(v.X * size.X * 0.92, v.Y * size.Y * 0.92, v.Z * size.Z * 0.92), egg.spots, Enum.Material.Neon)
		weldTo(shell, spot)
	end
	shell.Anchored = anchored == true
	return model
end

return CreatureModel
