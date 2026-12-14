-- Kit de interface: cria botões gordinhos, cantos redondos, contornos,
-- sons e animações "pop" para tudo parecer vivo.
local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")
local CollectionService = game:GetService("CollectionService")
local Debris = game:GetService("Debris")

local Config = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Config"))

local Kit = {}

Kit.Font = Enum.Font.FredokaOne

function Kit.new(className: string, props: { [string]: any }?, children: { Instance }?): any
	local inst = Instance.new(className)
	local parent = nil
	if props then
		for k, v in props do
			if k == "Parent" then
				parent = v
			else
				(inst :: any)[k] = v
			end
		end
	end
	if children then
		for _, c in children do
			c.Parent = inst
		end
	end
	if parent then
		inst.Parent = parent
	end
	return inst
end

function Kit.corner(parent: Instance, radius: number?): UICorner
	return Kit.new("UICorner", { CornerRadius = UDim.new(0, radius or 16), Parent = parent })
end

function Kit.stroke(parent: Instance, thickness: number?, color: Color3?): UIStroke
	return Kit.new("UIStroke", {
		Thickness = thickness or 3,
		Color = color or Color3.fromRGB(20, 10, 40),
		ApplyStrokeMode = Enum.ApplyStrokeMode.Border,
		Parent = parent,
	})
end

function Kit.gradient(parent: Instance, top: Color3, bottom: Color3): UIGradient
	return Kit.new("UIGradient", {
		Color = ColorSequence.new(top, bottom),
		Rotation = 90,
		Parent = parent,
	})
end

function Kit.rainbow(parent: Instance): UIGradient
	local g = Kit.new("UIGradient", {
		Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.fromRGB(255, 60, 60)),
			ColorSequenceKeypoint.new(0.2, Color3.fromRGB(255, 200, 0)),
			ColorSequenceKeypoint.new(0.4, Color3.fromRGB(60, 255, 90)),
			ColorSequenceKeypoint.new(0.6, Color3.fromRGB(0, 200, 255)),
			ColorSequenceKeypoint.new(0.8, Color3.fromRGB(170, 80, 255)),
			ColorSequenceKeypoint.new(1, Color3.fromRGB(255, 60, 200)),
		}),
		Parent = parent,
	})
	CollectionService:AddTag(g, "SpinGradient")
	return g
end

function Kit.text(parent: Instance, text: string, size: UDim2, pos: UDim2?, color: Color3?, props: { [string]: any }?): TextLabel
	local t = Kit.new("TextLabel", {
		BackgroundTransparency = 1,
		Size = size,
		Position = pos or UDim2.new(),
		Font = Kit.Font,
		Text = text,
		TextScaled = true,
		TextColor3 = color or Color3.new(1, 1, 1),
		Parent = parent,
	})
	Kit.new("UIStroke", { Thickness = 2.5, Color = Color3.fromRGB(20, 10, 40), Parent = t })
	if props then
		for k, v in props do
			(t :: any)[k] = v
		end
	end
	return t
end

function Kit.tween(obj: Instance, time: number, props: { [string]: any }, style: Enum.EasingStyle?, dir: Enum.EasingDirection?): Tween
	local tw = TweenService:Create(obj, TweenInfo.new(time, style or Enum.EasingStyle.Quad, dir or Enum.EasingDirection.Out), props)
	tw:Play()
	return tw
end

function Kit.scaleOf(obj: GuiObject): UIScale
	local s = obj:FindFirstChildOfClass("UIScale")
	if not s then
		s = Kit.new("UIScale", { Parent = obj })
	end
	return s :: UIScale
end

-- "pula" o elemento (efeito de mola)
function Kit.pop(obj: GuiObject, amount: number?)
	local s = Kit.scaleOf(obj)
	s.Scale = amount or 1.18
	Kit.tween(s, 0.35, { Scale = 1 }, Enum.EasingStyle.Back)
end

function Kit.popIn(obj: GuiObject)
	local s = Kit.scaleOf(obj)
	s.Scale = 0.3
	Kit.tween(s, 0.4, { Scale = 1 }, Enum.EasingStyle.Back)
end

function Kit.sound(name: string, volume: number?, pitch: number?)
	local id = Config.Sounds[name]
	if not id then
		return
	end
	local s = Instance.new("Sound")
	s.SoundId = id
	s.Volume = volume or 0.6
	s.PlaybackSpeed = pitch or 1
	s.Parent = SoundService
	s:Play()
	Debris:AddItem(s, 6)
end

-- Botão gordinho com sombra, gradiente e animação ao clicar
function Kit.button(parent: Instance, text: string, color: Color3, size: UDim2, pos: UDim2?, onClick: (() -> ())?): TextButton
	local btn = Kit.new("TextButton", {
		Size = size,
		Position = pos or UDim2.new(),
		BackgroundColor3 = color,
		AutoButtonColor = false,
		Text = "",
		Parent = parent,
	})
	Kit.corner(btn, 14)
	Kit.stroke(btn, 3)
	Kit.gradient(btn, Color3.new(1, 1, 1), Color3.fromRGB(190, 190, 190))
	local label = Kit.text(btn, text, UDim2.fromScale(0.9, 0.78), UDim2.fromScale(0.05, 0.11))
	label.Name = "Label"
	local scale = Kit.scaleOf(btn)
	btn.MouseEnter:Connect(function()
		Kit.tween(scale, 0.15, { Scale = 1.07 })
	end)
	btn.MouseLeave:Connect(function()
		Kit.tween(scale, 0.15, { Scale = 1 })
	end)
	btn.MouseButton1Down:Connect(function()
		Kit.tween(scale, 0.08, { Scale = 0.9 })
	end)
	btn.MouseButton1Up:Connect(function()
		Kit.tween(scale, 0.3, { Scale = 1 }, Enum.EasingStyle.Back)
	end)
	if onClick then
		btn.Activated:Connect(function()
			Kit.sound("Click", 0.5, 1.2)
			onClick()
		end)
	end
	return btn
end

function Kit.rarityColor(rarity: string): Color3
	local r = Config.Rarities[rarity]
	return if r then r.color else Color3.new(1, 1, 1)
end

-- Mostra um modelo dentro de um ViewportFrame
function Kit.viewport(parent: Instance, model: Model, size: UDim2, pos: UDim2?, distance: number?): (ViewportFrame, Camera)
	local vp = Kit.new("ViewportFrame", {
		Size = size,
		Position = pos or UDim2.new(),
		BackgroundTransparency = 1,
		Ambient = Color3.fromRGB(200, 200, 200),
		LightColor = Color3.fromRGB(255, 255, 255),
		LightDirection = Vector3.new(-1, -1, -1),
		Parent = parent,
	})
	local cam = Instance.new("Camera")
	cam.FieldOfView = 40
	cam.Parent = vp
	vp.CurrentCamera = cam
	model:PivotTo(CFrame.new())
	model.Parent = vp
	local _, ext = model:GetBoundingBox()
	local d = distance or (math.max(ext.X, ext.Y, ext.Z) * 1.9 + 1)
	cam.CFrame = CFrame.lookAt(Vector3.new(0, ext.Y * 0.12, -d), Vector3.zero)
	return vp, cam
end

return Kit
