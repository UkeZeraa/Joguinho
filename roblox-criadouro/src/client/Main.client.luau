-- ============================================================
--  CRIADOURO CAÓTICO — cliente (HUD, avisos, efeitos)
-- ============================================================
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ProximityPromptService = game:GetService("ProximityPromptService")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Format = require(Shared:WaitForChild("Format"))

local Kit = require(script.Parent:WaitForChild("Kit"))
local Effects = require(script.Parent:WaitForChild("Effects"))
local Hatch = require(script.Parent:WaitForChild("Hatch"))
local Panels = require(script.Parent:WaitForChild("Panels"))

local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local player = Players.LocalPlayer

local state = {} -- preenchido pelo servidor via Sync

local GREEN = Color3.fromRGB(60, 220, 90)
local RED = Color3.fromRGB(255, 80, 90)
local GOLD = Color3.fromRGB(255, 200, 40)

-- ------------------------------------------------------------
-- Telas
-- ------------------------------------------------------------
local hud = Kit.new("ScreenGui", { Name = "HUD", ResetOnSpawn = false, IgnoreGuiInset = true, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, Parent = player:WaitForChild("PlayerGui") })
local top = Kit.new("ScreenGui", { Name = "Avisos", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 5, Parent = player.PlayerGui })
local hatchGui = Kit.new("ScreenGui", { Name = "Chocar", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 10, Parent = player.PlayerGui })

-- ------------------------------------------------------------
-- Toasts (mensagens rápidas)
-- ------------------------------------------------------------
local toastHolder = Kit.new("Frame", { Size = UDim2.new(0, 520, 0, 300), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 170), BackgroundTransparency = 1, Parent = top })
Kit.new("UIListLayout", { Padding = UDim.new(0, 6), HorizontalAlignment = Enum.HorizontalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder, Parent = toastHolder })
local toastCount = 0

local function toast(text: string, color: Color3?)
	toastCount += 1
	local f = Kit.new("Frame", { Size = UDim2.new(1, 0, 0, 46), BackgroundColor3 = Color3.fromRGB(30, 15, 60), BackgroundTransparency = 0.15, LayoutOrder = toastCount, Parent = toastHolder })
	Kit.corner(f, 14)
	Kit.stroke(f, 3, color or Color3.new(1, 1, 1))
	local t = Kit.text(f, text, UDim2.new(0.95, 0, 0.72, 0), UDim2.fromScale(0.025, 0.14), color or Color3.new(1, 1, 1))
	Kit.popIn(f)
	local children = 0
	for _, c in toastHolder:GetChildren() do
		if c:IsA("Frame") then
			children += 1
		end
	end
	if children > 5 then
		for _, c in toastHolder:GetChildren() do
			if c:IsA("Frame") then
				c:Destroy()
				break
			end
		end
	end
	task.delay(3.2, function()
		if f.Parent then
			Kit.tween(f, 0.3, { BackgroundTransparency = 1 })
			Kit.tween(t, 0.3, { TextTransparency = 1 })
			task.wait(0.3)
			f:Destroy()
		end
	end)
end

-- ------------------------------------------------------------
-- Barra de moedas
-- ------------------------------------------------------------
local coinBar = Kit.new("Frame", { Size = UDim2.fromOffset(340, 76), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 12), BackgroundColor3 = GOLD, Parent = hud })
Kit.corner(coinBar, 38)
Kit.stroke(coinBar, 5)
Kit.gradient(coinBar, Color3.fromRGB(255, 240, 120), Color3.fromRGB(255, 160, 20))
Kit.text(coinBar, "💰", UDim2.fromOffset(62, 62), UDim2.fromOffset(8, 7))
local coinText = Kit.text(coinBar, "0", UDim2.new(1, -86, 0.8, 0), UDim2.new(0, 72, 0.1, 0), nil, { TextXAlignment = Enum.TextXAlignment.Left })
local incomeText = Kit.text(hud, "+0/s", UDim2.fromOffset(260, 30), UDim2.new(0.5, -130, 0, 90), GREEN)

local shownCoins = 0
local targetCoins = 0
local lastCoins = 0
local function onCoins()
	local c = player:GetAttribute("Coins") or 0
	targetCoins = c
	if c > lastCoins + 0.5 then
		Kit.pop(coinBar, 1.08)
	end
	lastCoins = c
end
player:GetAttributeChangedSignal("Coins"):Connect(onCoins)
onCoins()

local function onIncome()
	incomeText.Text = "+" .. Format.num(player:GetAttribute("Income") or 0) .. "/s"
end
player:GetAttributeChangedSignal("Income"):Connect(onIncome)
onIncome()

-- ------------------------------------------------------------
-- Faixa de evento + chips de sorte
-- ------------------------------------------------------------
local weatherBar = Kit.new("Frame", { Size = UDim2.fromOffset(440, 44), AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 122), BackgroundColor3 = Color3.new(1, 1, 1), Visible = false, Parent = hud })
Kit.corner(weatherBar, 22)
Kit.stroke(weatherBar, 4)
Kit.rainbow(weatherBar)
local weatherText = Kit.text(weatherBar, "", UDim2.new(0.94, 0, 0.78, 0), UDim2.fromScale(0.03, 0.11))

local chips = Kit.new("Frame", { Size = UDim2.fromOffset(240, 120), Position = UDim2.new(1, -250, 0, 12), BackgroundTransparency = 1, Parent = hud })
Kit.new("UIListLayout", { Padding = UDim.new(0, 6), HorizontalAlignment = Enum.HorizontalAlignment.Right, Parent = chips })
local function chip(color: Color3): TextLabel
	local f = Kit.new("Frame", { Size = UDim2.fromOffset(230, 36), BackgroundColor3 = color, Visible = false, Parent = chips })
	Kit.corner(f, 18)
	Kit.stroke(f, 3)
	return Kit.text(f, "", UDim2.new(0.92, 0, 0.75, 0), UDim2.fromScale(0.04, 0.12))
end
local luckChip = chip(Color3.fromRGB(60, 200, 90))
local serverLuckChip = chip(Color3.fromRGB(40, 160, 70))
local lockChip = chip(Color3.fromRGB(60, 140, 255))

-- ------------------------------------------------------------
-- Menu lateral
-- ------------------------------------------------------------
local menu = Kit.new("Frame", { Size = UDim2.fromOffset(92, 560), AnchorPoint = Vector2.new(0, 0.5), Position = UDim2.new(0, 12, 0.55, 0), BackgroundTransparency = 1, Parent = hud })
Kit.new("UIListLayout", { Padding = UDim.new(0, 8), VerticalAlignment = Enum.VerticalAlignment.Center, Parent = menu })
local dots: { [string]: Frame } = {}

local function menuButton(name: string, emoji: string, label: string, color: Color3)
	local b = Kit.button(menu, "", color, UDim2.fromOffset(84, 80), nil, function()
		Panels.open(name)
	end)
	local l = b:FindFirstChild("Label") :: TextLabel
	l.Text = emoji
	l.Size = UDim2.fromScale(0.8, 0.58)
	l.Position = UDim2.fromScale(0.1, 0.04)
	Kit.text(b, label, UDim2.fromScale(0.96, 0.3), UDim2.fromScale(0.02, 0.64))
	local dot = Kit.new("Frame", { Size = UDim2.fromOffset(24, 24), Position = UDim2.new(1, -16, 0, -8), BackgroundColor3 = RED, Visible = false, Parent = b })
	Kit.corner(dot, 12)
	Kit.stroke(dot, 2)
	Kit.text(dot, "!", UDim2.fromScale(1, 1))
	dots[name] = dot
end
menuButton("Ovos", "🥚", "OVOS", Color3.fromRGB(255, 200, 40))
menuButton("Loja", "💎", "LOJA", Color3.fromRGB(255, 80, 160))
menuButton("Diario", "🎁", "DIÁRIO", Color3.fromRGB(60, 220, 90))
menuButton("Codigos", "🔑", "CÓDIGOS", Color3.fromRGB(60, 170, 255))
menuButton("Indice", "📖", "ÍNDICE", Color3.fromRGB(170, 90, 255))
menuButton("Rebirth", "♻️", "REBIRTH", Color3.fromRGB(255, 140, 40))

-- Botões de baixo: casa e cadeado
local homeBtn = Kit.button(hud, "🏠 BASE", Color3.fromRGB(80, 200, 255), UDim2.fromOffset(150, 62), UDim2.new(1, -330, 1, -84), function()
	local home = player:GetAttribute("Home")
	local char = player.Character
	if home and char then
		char:PivotTo(home)
		Kit.sound("Whoosh", 0.5, 1)
	end
end)
local lockBtn = Kit.button(hud, "🔒 TRANCAR", Color3.fromRGB(120, 120, 255), UDim2.fromOffset(160, 62), UDim2.new(1, -172, 1, -84), function()
	Remotes.LockBase:InvokeServer()
end)
local _ = homeBtn

-- ------------------------------------------------------------
-- Anúncios grandes (raros, eventos, roubos)
-- ------------------------------------------------------------
local announceQueue = {}
local announcing = false

local function showAnnounce(text: string, rarity: string?, big: boolean?)
	local color = if rarity then Kit.rarityColor(rarity) else Color3.new(1, 1, 1)
	local f = Kit.new("Frame", { Size = UDim2.new(0.8, 0, 0, if big then 84 else 60), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.3), BackgroundColor3 = Color3.fromRGB(25, 10, 50), BackgroundTransparency = 0.2, Parent = top })
	Kit.new("UISizeConstraint", { MaxSize = Vector2.new(900, 120), Parent = f })
	Kit.corner(f, 20)
	local stroke = Kit.stroke(f, 5, color)
	local t = Kit.text(f, text, UDim2.new(0.96, 0, 0.76, 0), UDim2.fromScale(0.02, 0.12), color)
	if big or (rarity and Config.Rarities[rarity] and Config.Rarities[rarity].rainbow) then
		Kit.rainbow(t)
		local g = Kit.rainbow(stroke)
		local _ = g
	end
	Kit.popIn(f)
	Kit.sound(if big then "Reveal" else "Coin", 0.5, if big then 1.1 else 1.5)
	if big then
		local flash = Kit.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = color, BackgroundTransparency = 0.5, Parent = top })
		Kit.tween(flash, 0.6, { BackgroundTransparency = 1 })
		task.delay(0.7, function()
			flash:Destroy()
		end)
	end
	task.wait(if big then 3.5 else 2.4)
	Kit.tween(Kit.scaleOf(f), 0.25, { Scale = 0 }, Enum.EasingStyle.Back, Enum.EasingDirection.In)
	task.wait(0.25)
	f:Destroy()
end

local function announce(text: string, rarity: string?, big: boolean?)
	table.insert(announceQueue, { text, rarity, big })
	if #announceQueue > 4 then
		table.remove(announceQueue, 1)
	end
	if announcing then
		return
	end
	announcing = true
	while #announceQueue > 0 do
		local a = table.remove(announceQueue, 1)
		pcall(showAnnounce, a[1], a[2], a[3])
	end
	announcing = false
end

-- Alerta vermelho de roubo
local function stolenAlert(text: string)
	Kit.sound("Alarm", 0.9, 0.6)
	local edge = Kit.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Parent = top })
	local stroke = Kit.new("UIStroke", { Thickness = 30, Color = RED, Parent = edge })
	local t = Kit.text(top, text, UDim2.new(0.8, 0, 0, 70), UDim2.new(0.1, 0, 0.42, 0), RED)
	Kit.popIn(t)
	for _ = 1, 4 do
		Kit.tween(stroke, 0.25, { Transparency = 0.8 })
		task.wait(0.3)
		Kit.tween(stroke, 0.25, { Transparency = 0 })
		task.wait(0.3)
	end
	edge:Destroy()
	t:Destroy()
end

-- Janela simples (ganhos offline etc.)
local function popup(title: string, text: string)
	local f = Kit.new("Frame", { Size = UDim2.fromOffset(460, 260), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = Color3.fromRGB(80, 50, 170), Parent = top })
	Kit.corner(f, 22)
	Kit.stroke(f, 5)
	Kit.gradient(f, Color3.fromRGB(140, 90, 255), Color3.fromRGB(70, 40, 150))
	local tt = Kit.text(f, title, UDim2.new(0.9, 0, 0, 50), UDim2.new(0.05, 0, 0, 12))
	Kit.rainbow(tt)
	Kit.text(f, text, UDim2.new(0.9, 0, 0, 100), UDim2.new(0.05, 0, 0, 70), nil, { TextWrapped = true })
	Kit.button(f, "EBA!", GREEN, UDim2.fromOffset(180, 56), UDim2.new(0.5, -90, 1, -72), function()
		f:Destroy()
	end)
	Kit.popIn(f)
	Kit.sound("Reveal", 0.6, 1.2)
end

-- ------------------------------------------------------------
-- Eventos do servidor
-- ------------------------------------------------------------
Remotes.Notify.OnClientEvent:Connect(function(text, color)
	toast(text, color)
end)
Remotes.Announce.OnClientEvent:Connect(function(text, rarity, big)
	task.spawn(announce, text, rarity, big)
end)
Remotes.Hatched.OnClientEvent:Connect(function(eggId, results)
	local reopen = Panels.isOpen("Ovos")
	Panels.close()
	task.spawn(function()
		Hatch.play(eggId, results)
		if reopen and not Hatch.isBusy() then
			Panels.open("Ovos")
		end
	end)
end)
Remotes.Stolen.OnClientEvent:Connect(function(text)
	task.spawn(stolenAlert, text)
end)
Remotes.Popup.OnClientEvent:Connect(popup)
Remotes.FloatText.OnClientEvent:Connect(function(pos, text, color, burst)
	Effects.floatText(pos, text, color)
	Kit.sound("Coin", 0.6, 1.4)
	if burst then
		-- moedinhas voando para a barra
		for i = 1, 12 do
			local c = Kit.text(top, "💰", UDim2.fromOffset(40, 40), UDim2.new(0.5, math.random(-200, 200), 0.6, math.random(-80, 80)))
			task.delay(i * 0.03, function()
				Kit.tween(c, 0.5, { Position = UDim2.new(0.5, -20, 0, 20) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
				task.wait(0.5)
				c:Destroy()
				Kit.pop(coinBar, 1.06)
			end)
		end
	end
end)
Remotes.Sync.OnClientEvent:Connect(function(data)
	for k, v in data do
		state[k] = v
	end
	dots.Diario.Visible = data.daily and data.daily.canClaim or false
	dots.Rebirth.Visible = (player:GetAttribute("Coins") or 0) >= (state.rebirthCost or math.huge)
	Panels.refresh()
end)

-- Pedestais de ovo: E abre, R mostra as chances
ProximityPromptService.PromptTriggered:Connect(function(prompt)
	local eggId = prompt:GetAttribute("EggId")
	if eggId then
		local count = if state.passes and state.passes.TripleHatch then 3 else 1
		Panels.buyEgg(eggId, count)
		return
	end
	if prompt:GetAttribute("EggOdds") then
		Panels.open("Ovos")
	end
end)

-- ------------------------------------------------------------
-- Loop do HUD
-- ------------------------------------------------------------
RunService.RenderStepped:Connect(function(dt)
	-- contador de moedas "rolando"
	if math.abs(targetCoins - shownCoins) > 0.5 then
		shownCoins += (targetCoins - shownCoins) * math.min(1, dt * 8)
	else
		shownCoins = targetCoins
	end
	coinText.Text = Format.num(shownCoins)
end)

task.spawn(function()
	while true do
		local now = os.time()
		local w = workspace:GetAttribute("Weather")
		if w and w ~= "" and Config.Weathers[w] then
			weatherBar.Visible = true
			weatherText.Text = Config.Weathers[w].name .. "  " .. Format.time((workspace:GetAttribute("WeatherEnds") or now) - now)
		else
			weatherBar.Visible = false
		end
		local luck = player:GetAttribute("Luck") or 1
		luckChip.Parent.Visible = luck > 1
		luckChip.Text = "🍀 Sorte x" .. Format.num(luck)
		local sl = (workspace:GetAttribute("ServerLuckUntil") or 0) - now
		serverLuckChip.Parent.Visible = sl > 0
		serverLuckChip.Text = "🌍 Sorte do servidor " .. Format.time(sl)
		local locked = player:GetAttribute("LockedFor") or 0
		lockChip.Parent.Visible = locked > 0
		lockChip.Text = "🛡️ Base protegida " .. Format.time(locked)
		local ready = player:GetAttribute("LockReadyIn") or 0
		local label = lockBtn:FindFirstChild("Label") :: TextLabel
		label.Text = if locked > 0 then "🔒 " .. Format.time(locked) elseif ready > 0 then "⏳ " .. Format.time(ready) else "🔒 TRANCAR"
		if state.daily and not state.daily.canClaim then
			state.daily.nextIn = math.max(0, state.daily.nextIn - 1)
			if state.daily.nextIn <= 0 then
				state.daily.canClaim = true
				dots.Diario.Visible = true
			end
		end
		dots.Rebirth.Visible = (player:GetAttribute("Coins") or 0) >= (state.rebirthCost or math.huge)
		-- pulsar os pontinhos de aviso
		for _, d in dots do
			if d.Visible then
				Kit.pop(d, 1.3)
			end
		end
		task.wait(1)
	end
end)

-- ------------------------------------------------------------
Effects.init()
Hatch.init(hatchGui)
Panels.init(hud, state, toast)
pcall(function()
	StarterGui:SetCore("ResetButtonCallback", true)
end)

task.delay(2, function()
	toast("Bem-vindo ao " .. Config.GameName .. "! 🥚 Abra ovos no centro!", GOLD)
end)
