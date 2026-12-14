-- A ANIMAÇÃO DE CHOCAR: ovo tremendo cada vez mais, rachando,
-- clarão branco, raios girando, confete e a criatura revelada.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Shared = game:GetService("ReplicatedStorage"):WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Format = require(Shared:WaitForChild("Format"))
local CreatureModel = require(Shared:WaitForChild("CreatureModel"))
local Kit = require(script.Parent.Kit)

local Hatch = {}

local player = Players.LocalPlayer
local gui: ScreenGui
local queue = {}
local busy = false

local CONFETTI = {
	Color3.fromRGB(255, 70, 120), Color3.fromRGB(255, 200, 0), Color3.fromRGB(60, 255, 120),
	Color3.fromRGB(0, 200, 255), Color3.fromRGB(180, 90, 255), Color3.fromRGB(255, 255, 255),
}

local function confetti(parent: Instance, center: UDim2, amount: number)
	for _ = 1, amount do
		local size = math.random(8, 16)
		local f = Kit.new("Frame", {
			Size = UDim2.fromOffset(size, size * 0.6),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = center,
			BackgroundColor3 = CONFETTI[math.random(1, #CONFETTI)],
			BorderSizePixel = 0,
			Rotation = math.random(0, 360),
			ZIndex = 20,
			Parent = parent,
		})
		local angle = math.random() * math.pi * 2
		local dist = math.random(150, 420)
		local target = center + UDim2.fromOffset(math.cos(angle) * dist, math.sin(angle) * dist * 0.7 + 180)
		Kit.tween(f, math.random(9, 15) / 10, { Position = target, Rotation = f.Rotation + math.random(-400, 400), BackgroundTransparency = 1 }, Enum.EasingStyle.Quad)
		task.delay(1.6, function()
			f:Destroy()
		end)
	end
end

local function makeRays(parent: Instance, center: UDim2, size: number): Frame
	local holder = Kit.new("Frame", {
		Size = UDim2.fromOffset(size, size),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = center,
		BackgroundTransparency = 1,
		Parent = parent,
	})
	for i = 0, 11 do
		Kit.new("Frame", {
			Size = UDim2.new(0, size * 0.07, 1, 0),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = UDim2.fromScale(0.5, 0.5),
			Rotation = i * 15,
			BackgroundColor3 = Color3.new(1, 1, 1),
			BackgroundTransparency = 0.8,
			BorderSizePixel = 0,
			Parent = holder,
		})
	end
	return holder
end

local function playOne(eggId: string, results)
	local egg = Config.getEgg(eggId)
	if not egg then
		return
	end
	local n = #results
	local cam = workspace.CurrentCamera
	local screen = cam.ViewportSize
	local slotSize = math.min(if n == 1 then 330 else 230, screen.X / (n + 0.4))

	local overlay = Kit.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.fromRGB(10, 0, 30),
		BackgroundTransparency = 1,
		Parent = gui,
	})
	Kit.tween(overlay, 0.25, { BackgroundTransparency = 0.35 })

	local skip = false
	local conn = UserInputService.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
			skip = true
		end
	end)

	-- montar slots
	local slots = {}
	local best = 1
	for i, r in results do
		local x = (i - (n + 1) / 2) * (slotSize + 20)
		local center = UDim2.new(0.5, x, 0.45, 0)
		local rays = makeRays(overlay, center, slotSize * 1.7)
		local eggModel = CreatureModel.buildEgg(egg, 1, true)
		local vp, vcam = Kit.viewport(overlay, eggModel, UDim2.fromOffset(slotSize, slotSize), nil, 9)
		vp.AnchorPoint = Vector2.new(0.5, 0.5)
		vp.Position = center
		vp.ZIndex = 5
		Kit.popIn(vp)
		local rarityOrder = Config.Rarities[Config.Creatures[r.id].rarity].order
		best = math.max(best, rarityOrder)
		table.insert(slots, { r = r, center = center, rays = rays, vp = vp, cam = vcam, model = eggModel })
	end

	-- FASE 1: ovo tremendo (cada vez mais forte)
	local shakeTime = 1.5
	local start = os.clock()
	local cracks = { 0.45, 0.9, 1.25 }
	local nextCrack = 1
	local shakeConn = RunService.RenderStepped:Connect(function()
		local t = os.clock() - start
		local power = (t / shakeTime) ^ 2
		for _, s in slots do
			local angle = math.sin(t * (20 + power * 40)) * (0.15 + power * 0.5)
			s.model:PivotTo(CFrame.Angles(0, t * 2, angle) * CFrame.new(0, math.abs(math.sin(t * 12)) * power * 0.4, 0))
			s.rays.Rotation = t * 40
		end
		if nextCrack <= #cracks and t >= cracks[nextCrack] then
			Kit.sound("Crack", 0.7, 0.8 + nextCrack * 0.25)
			for _, s in slots do
				Kit.pop(s.vp, 1.12)
			end
			nextCrack += 1
		end
	end)
	while os.clock() - start < shakeTime and not skip do
		task.wait()
	end
	shakeConn:Disconnect()
	skip = false

	-- FASE 2: clarão!
	local flash = Kit.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 0, ZIndex = 30, Parent = overlay })
	Kit.tween(flash, 0.5, { BackgroundTransparency = 1 })
	task.delay(0.6, function()
		flash:Destroy()
	end)
	Kit.sound("Reveal", 0.8, 0.9 + best * 0.06)

	for _, s in slots do
		local r = s.r
		local def = Config.Creatures[r.id]
		local rarity = Config.Rarities[def.rarity]
		s.model:Destroy()
		local creature = CreatureModel.build(r.id, r.mut, true)
		s.model = creature
		creature:PivotTo(CFrame.new())
		creature.Parent = s.vp
		local _, ext = creature:GetBoundingBox()
		local d = math.max(ext.X, ext.Y, ext.Z) * 1.9 + 1
		s.cam.CFrame = CFrame.lookAt(Vector3.new(0, ext.Y * 0.1, -d), Vector3.zero)
		Kit.popIn(s.vp)

		local color = if r.mut then Config.Mutations[r.mut].color else rarity.color
		for _, ray in s.rays:GetChildren() do
			if ray:IsA("Frame") then
				ray.BackgroundColor3 = color
				ray.BackgroundTransparency = 0.55
			end
		end
		confetti(overlay, s.center, if rarity.order >= 5 then 70 else 35)

		-- textos
		local info = Kit.new("Frame", {
			Size = UDim2.fromOffset(slotSize * 1.25, slotSize * 0.62),
			AnchorPoint = Vector2.new(0.5, 0),
			Position = s.center + UDim2.fromOffset(0, slotSize * 0.48),
			BackgroundTransparency = 1,
			ZIndex = 10,
			Parent = overlay,
		})
		local y = 0
		if r.new then
			local newTag = Kit.text(info, "✨ NOVO! ✨", UDim2.fromScale(1, 0.18), UDim2.fromScale(0, y), Color3.fromRGB(255, 255, 120))
			Kit.popIn(newTag)
			y += 0.18
		end
		if r.mut then
			local m = Kit.text(info, "⭐ " .. Config.Mutations[r.mut].label .. " x" .. Config.Mutations[r.mut].mult .. " ⭐", UDim2.fromScale(1, 0.2), UDim2.fromScale(0, y), Config.Mutations[r.mut].color)
			if r.mut == "ArcoIris" then
				Kit.rainbow(m)
			end
			y += 0.2
		end
		local rt = Kit.text(info, string.upper(def.rarity), UDim2.fromScale(1, 0.24), UDim2.fromScale(0, y), rarity.color)
		if rarity.rainbow then
			Kit.rainbow(rt)
		end
		Kit.text(info, def.name, UDim2.fromScale(1, 0.26), UDim2.fromScale(0, y + 0.24))
		Kit.text(info, "💰 " .. Format.num(Config.creatureIncome(r.id, r.mut)) .. "/s", UDim2.fromScale(1, 0.18), UDim2.fromScale(0, y + 0.5), Color3.fromRGB(255, 235, 60))
		Kit.popIn(info)
	end

	-- tela tremendo nos raros
	local shaking = best >= 5
	local camShake
	if shaking then
		local t0 = os.clock()
		camShake = RunService.RenderStepped:Connect(function()
			local t = os.clock() - t0
			if t > 0.6 then
				camShake:Disconnect()
				return
			end
			local k = (1 - t / 0.6) * 0.6
			cam.CFrame = cam.CFrame * CFrame.new(math.random(-10, 10) / 10 * k, math.random(-10, 10) / 10 * k, 0)
		end)
	end

	-- FASE 3: criatura girando
	local spinStart = os.clock()
	local spinConn = RunService.RenderStepped:Connect(function()
		local t = os.clock() - spinStart
		for _, s in slots do
			s.model:PivotTo(CFrame.Angles(0, math.sin(t * 1.5) * 0.6, 0) * CFrame.new(0, math.abs(math.sin(t * 4)) * 0.3, 0))
			s.rays.Rotation = 40 + t * 30
		end
	end)
	local showTime = if best >= 5 then 3.2 else 2.2
	while os.clock() - spinStart < showTime and not (skip and os.clock() - spinStart > 0.5) do
		task.wait()
	end
	spinConn:Disconnect()
	conn:Disconnect()

	Kit.tween(overlay, 0.25, { BackgroundTransparency = 1 })
	for _, d in overlay:GetDescendants() do
		if d:IsA("GuiObject") then
			Kit.tween(d, 0.2, { Size = UDim2.fromOffset(0, 0) })
		end
	end
	task.wait(0.25)
	overlay:Destroy()
end

function Hatch.play(eggId: string, results)
	table.insert(queue, { eggId = eggId, results = results })
	if busy then
		return
	end
	busy = true
	while #queue > 0 do
		local item = table.remove(queue, 1)
		local ok, err = pcall(playOne, item.eggId, item.results)
		if not ok then
			warn("[Hatch]", err)
		end
	end
	busy = false
end

function Hatch.isBusy(): boolean
	return busy
end

function Hatch.init(screen: ScreenGui)
	gui = screen
	local _ = player
end

return Hatch
