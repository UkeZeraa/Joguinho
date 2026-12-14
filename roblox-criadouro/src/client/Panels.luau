-- Janelas: Ovos, Loja, Diário, Códigos, Índice e Rebirth.
local Players = game:GetService("Players")
local MarketplaceService = game:GetService("MarketplaceService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Format = require(Shared:WaitForChild("Format"))
local CreatureModel = require(Shared:WaitForChild("CreatureModel"))
local Kit = require(script.Parent.Kit)

local Panels = {}

local player = Players.LocalPlayer
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local gui: ScreenGui
local state: any
local toast: (string, Color3?) -> ()
local windows: { [string]: Frame } = {}
local builders: { [string]: (Frame) -> () } = {}
local openName: string? = nil

local GREEN = Color3.fromRGB(60, 220, 90)
local RED = Color3.fromRGB(255, 80, 90)
local GOLD = Color3.fromRGB(255, 200, 40)
local GRAY = Color3.fromRGB(140, 140, 160)

-- ------------------------------------------------------------
-- Janela base
-- ------------------------------------------------------------
local function makeWindow(name: string, title: string, color: Color3): Frame
	local win = Kit.new("Frame", {
		Name = name,
		Size = UDim2.fromScale(0.62, 0.72),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.52),
		BackgroundColor3 = Color3.fromRGB(45, 25, 90),
		Visible = false,
		ZIndex = 2,
		Parent = gui,
	})
	Kit.new("UISizeConstraint", { MaxSize = Vector2.new(760, 540), MinSize = Vector2.new(300, 260), Parent = win })
	Kit.corner(win, 22)
	Kit.stroke(win, 5)
	Kit.gradient(win, Color3.fromRGB(110, 70, 200), Color3.fromRGB(60, 30, 120))

	local bar = Kit.new("Frame", { Size = UDim2.new(1, 0, 0, 58), BackgroundColor3 = color, Parent = win })
	Kit.corner(bar, 22)
	Kit.stroke(bar, 4)
	Kit.gradient(bar, Color3.new(1, 1, 1), Color3.fromRGB(180, 180, 180))
	Kit.text(bar, title, UDim2.new(1, -120, 0.8, 0), UDim2.new(0, 20, 0.1, 0), nil, { TextXAlignment = Enum.TextXAlignment.Left })
	Kit.button(bar, "X", RED, UDim2.fromOffset(48, 48), UDim2.new(1, -54, 0, 5), function()
		Panels.close()
	end)

	Kit.new("ScrollingFrame", {
		Name = "Body",
		Size = UDim2.new(1, -24, 1, -76),
		Position = UDim2.new(0, 12, 0, 66),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 8,
		CanvasSize = UDim2.new(),
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		Parent = win,
	})
	windows[name] = win
	return win
end

local function clear(body: Instance)
	for _, c in body:GetChildren() do
		if not c:IsA("UIListLayout") and not c:IsA("UIGridLayout") and not c:IsA("UIPadding") then
			c:Destroy()
		end
	end
end

local function list(body: Instance, padding: number?)
	if not body:FindFirstChildOfClass("UIListLayout") then
		Kit.new("UIListLayout", { Padding = UDim.new(0, padding or 10), SortOrder = Enum.SortOrder.LayoutOrder, HorizontalAlignment = Enum.HorizontalAlignment.Center, Parent = body })
		Kit.new("UIPadding", { PaddingTop = UDim.new(0, 6), PaddingBottom = UDim.new(0, 10), Parent = body })
	end
end

local function card(body: Instance, height: number, color: Color3?, order: number?): Frame
	local c = Kit.new("Frame", {
		Size = UDim2.new(1, -16, 0, height),
		BackgroundColor3 = color or Color3.fromRGB(80, 50, 160),
		LayoutOrder = order or 0,
		Parent = body,
	})
	Kit.corner(c, 16)
	Kit.stroke(c, 3)
	return c
end

function Panels.open(name: string)
	if openName == name then
		Panels.close()
		return
	end
	Panels.close()
	local win = windows[name]
	if not win then
		return
	end
	openName = name
	builders[name](win:FindFirstChild("Body") :: Frame)
	win.Visible = true
	Kit.popIn(win)
	Kit.sound("Whoosh", 0.4, 1.3)
end

function Panels.close()
	if openName and windows[openName] then
		windows[openName].Visible = false
	end
	openName = nil
end

function Panels.refresh()
	if openName and windows[openName] then
		builders[openName](windows[openName]:FindFirstChild("Body") :: Frame)
	end
end

function Panels.isOpen(name: string): boolean
	return openName == name
end

-- ------------------------------------------------------------
-- OVOS
-- ------------------------------------------------------------
local function buyEgg(eggId: string, count: number)
	local ok, msg = Remotes.BuyEgg:InvokeServer(eggId, count)
	if not ok and msg then
		toast(msg, RED)
		Kit.sound("Alarm", 0.5, 0.7)
	end
	return ok
end
Panels.buyEgg = buyEgg

builders.Ovos = function(body)
	clear(body)
	list(body)
	local luck = player:GetAttribute("Luck") or 1
	local triple = state.passes and state.passes.TripleHatch
	for i, egg in Config.Eggs do
		local c = card(body, 150, nil, i)
		Kit.gradient(c, egg.color:Lerp(Color3.fromRGB(90, 60, 180), 0.55), Color3.fromRGB(60, 35, 130))
		local eggModel = CreatureModel.buildEgg(egg, 1, true)
		Kit.viewport(c, eggModel, UDim2.fromOffset(120, 130), UDim2.fromOffset(8, 10), 7)

		Kit.text(c, egg.name, UDim2.new(0.4, 0, 0, 34), UDim2.fromOffset(135, 8), nil, { TextXAlignment = Enum.TextXAlignment.Left })
		local free = state.freeEggs and state.freeEggs[egg.id] or 0
		local priceText = if free > 0 then ("🎁 GRÁTIS x" .. free) elseif egg.robux then ("R$ " .. Config.Products.RainbowEgg.price) else ("💰 " .. Format.num(egg.price))
		local price = Kit.text(c, priceText, UDim2.new(0.4, 0, 0, 28), UDim2.fromOffset(135, 42), if free > 0 then GREEN else GOLD, { TextXAlignment = Enum.TextXAlignment.Left })
		if egg.robux then
			Kit.rainbow(price)
		end

		-- chances (já com a sorte aplicada)
		local odds = Config.effectiveWeights(egg, luck)
		local oddsFrame = Kit.new("Frame", { Size = UDim2.new(0.42, 0, 0, 70), Position = UDim2.fromOffset(135, 74), BackgroundTransparency = 1, Parent = c })
		Kit.new("UIGridLayout", { CellSize = UDim2.new(0.5, -4, 0, 20), CellPadding = UDim2.fromOffset(4, 2), SortOrder = Enum.SortOrder.LayoutOrder, Parent = oddsFrame })
		for order, rarity in Config.RarityOrder do
			if odds[rarity] then
				local t = Kit.text(oddsFrame, rarity .. " " .. Format.percent(odds[rarity]), UDim2.new(), nil, Kit.rarityColor(rarity), { LayoutOrder = order, TextXAlignment = Enum.TextXAlignment.Left })
				if Config.Rarities[rarity].rainbow then
					Kit.rainbow(t)
				end
			end
		end

		Kit.button(c, "ABRIR 1", GREEN, UDim2.new(0.22, 0, 0, 56), UDim2.new(0.76, 0, 0, 14), function()
			buyEgg(egg.id, 1)
		end)
		if not egg.robux then
			if triple then
				Kit.button(c, "ABRIR 3", Color3.fromRGB(255, 120, 200), UDim2.new(0.22, 0, 0, 56), UDim2.new(0.76, 0, 0, 80), function()
					buyEgg(egg.id, 3)
				end)
			else
				Kit.button(c, "🔒 ABRIR 3", GRAY, UDim2.new(0.22, 0, 0, 56), UDim2.new(0.76, 0, 0, 80), function()
					local pass = Config.GamePasses.TripleHatch
					if pass.id ~= 0 then
						MarketplaceService:PromptGamePassPurchase(player, pass.id)
					else
						toast("Passe Ovo Triplo em breve!", GOLD)
					end
				end)
			end
		end
	end
	local note = card(body, 46, Color3.fromRGB(40, 25, 80), 100)
	Kit.text(note, "🍀 Sorte atual: x" .. Format.num(luck) .. "  •  Mutações: Dourado x3, Neon x8, Arco-Íris x25", UDim2.new(1, -20, 0.7, 0), UDim2.new(0, 10, 0.15, 0))
end

-- ------------------------------------------------------------
-- LOJA
-- ------------------------------------------------------------
local PASS_ORDER = { "DoubleCoins", "Luck", "TripleHatch", "AutoCollect", "Vip" }
local PRODUCT_ORDER = { "ServerLuck", "RainbowEgg", "CoinsSmall", "CoinsBig", "Lock10" }

builders.Loja = function(body)
	clear(body)
	list(body)
	local h = card(body, 44, Color3.fromRGB(255, 80, 160), 0)
	Kit.text(h, "💎 PASSES (para sempre)", UDim2.new(1, -20, 0.75, 0), UDim2.new(0, 10, 0.12, 0))
	for i, key in PASS_ORDER do
		local pass = Config.GamePasses[key]
		local c = card(body, 86, nil, i)
		Kit.text(c, pass.name, UDim2.new(0.62, 0, 0, 36), UDim2.fromOffset(14, 8), nil, { TextXAlignment = Enum.TextXAlignment.Left })
		Kit.text(c, pass.desc, UDim2.new(0.62, 0, 0, 26), UDim2.fromOffset(14, 48), Color3.fromRGB(220, 210, 255), { TextXAlignment = Enum.TextXAlignment.Left })
		local owned = state.passes and state.passes[key]
		if owned then
			Kit.button(c, "✅ JÁ TEM", GRAY, UDim2.new(0.3, 0, 0, 58), UDim2.new(0.68, 0, 0, 14), nil)
		elseif pass.id == 0 then
			Kit.button(c, "EM BREVE", GRAY, UDim2.new(0.3, 0, 0, 58), UDim2.new(0.68, 0, 0, 14), nil)
		else
			Kit.button(c, "R$ " .. pass.price, GREEN, UDim2.new(0.3, 0, 0, 58), UDim2.new(0.68, 0, 0, 14), function()
				MarketplaceService:PromptGamePassPurchase(player, pass.id)
			end)
		end
	end
	local h2 = card(body, 44, Color3.fromRGB(60, 180, 255), 10)
	Kit.text(h2, "⚡ TURBINAR AGORA", UDim2.new(1, -20, 0.75, 0), UDim2.new(0, 10, 0.12, 0))
	for i, key in PRODUCT_ORDER do
		local product = Config.Products[key]
		local c = card(body, 86, nil, 10 + i)
		Kit.text(c, product.name, UDim2.new(0.62, 0, 0, 36), UDim2.fromOffset(14, 8), nil, { TextXAlignment = Enum.TextXAlignment.Left })
		Kit.text(c, product.desc, UDim2.new(0.62, 0, 0, 26), UDim2.fromOffset(14, 48), Color3.fromRGB(220, 210, 255), { TextXAlignment = Enum.TextXAlignment.Left })
		if product.id == 0 then
			Kit.button(c, "EM BREVE", GRAY, UDim2.new(0.3, 0, 0, 58), UDim2.new(0.68, 0, 0, 14), nil)
		else
			Kit.button(c, "R$ " .. product.price, GOLD, UDim2.new(0.3, 0, 0, 58), UDim2.new(0.68, 0, 0, 14), function()
				MarketplaceService:PromptProductPurchase(player, product.id)
			end)
		end
	end
end

-- ------------------------------------------------------------
-- DIÁRIO
-- ------------------------------------------------------------
builders["Diario"] = function(body)
	clear(body)
	list(body)
	local daily = state.daily or { day = 1, canClaim = false, nextIn = 0 }
	local grid = Kit.new("Frame", { Size = UDim2.new(1, -16, 0, 250), BackgroundTransparency = 1, LayoutOrder = 1, Parent = body })
	Kit.new("UIGridLayout", { CellSize = UDim2.new(0.25, -8, 0, 118), CellPadding = UDim2.fromOffset(8, 8), HorizontalAlignment = Enum.HorizontalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder, Parent = grid })
	for i, reward in Config.Daily do
		local isToday = i == daily.day
		local done = i < daily.day
		local color = if isToday then GOLD elseif done then GREEN else Color3.fromRGB(90, 60, 170)
		local c = Kit.new("Frame", { BackgroundColor3 = color, LayoutOrder = i, Parent = grid })
		Kit.corner(c, 16)
		Kit.stroke(c, 3)
		Kit.text(c, "DIA " .. i, UDim2.new(1, 0, 0.3, 0), UDim2.fromScale(0, 0.05))
		Kit.text(c, (if done then "✅ " else "") .. reward.label, UDim2.new(0.9, 0, 0.5, 0), UDim2.fromScale(0.05, 0.4), nil, { TextWrapped = true })
		if isToday then
			Kit.pop(c, 1.1)
		end
	end
	local bottom = card(body, 90, Color3.fromRGB(40, 25, 80), 2)
	if daily.canClaim then
		Kit.button(bottom, "🎁 PEGAR RECOMPENSA!", GREEN, UDim2.new(0.6, 0, 0, 64), UDim2.new(0.2, 0, 0, 13), function()
			local ok, msg = Remotes.ClaimDaily:InvokeServer()
			if ok then
				toast("🎁 " .. msg, GREEN)
				Kit.sound("Reveal", 0.6, 1.2)
			elseif msg then
				toast(msg, RED)
			end
		end)
	else
		Kit.text(bottom, "Volte em " .. Format.time(daily.nextIn) .. " para o próximo prêmio!", UDim2.new(0.9, 0, 0.5, 0), UDim2.fromScale(0.05, 0.25))
	end
	local hint = card(body, 40, Color3.fromRGB(40, 25, 80), 3)
	Kit.text(hint, "Não perca um dia, senão a sequência volta pro começo!", UDim2.new(0.95, 0, 0.7, 0), UDim2.fromScale(0.025, 0.15), Color3.fromRGB(220, 210, 255))
end

-- ------------------------------------------------------------
-- CÓDIGOS
-- ------------------------------------------------------------
builders["Codigos"] = function(body)
	clear(body)
	list(body)
	local c = card(body, 200, nil, 1)
	Kit.text(c, "Digite um código dos YouTubers! 🎥", UDim2.new(0.9, 0, 0, 36), UDim2.new(0.05, 0, 0, 12))
	local box = Kit.new("TextBox", {
		Size = UDim2.new(0.8, 0, 0, 56),
		Position = UDim2.new(0.1, 0, 0, 58),
		BackgroundColor3 = Color3.new(1, 1, 1),
		Font = Kit.Font,
		PlaceholderText = "CÓDIGO",
		Text = "",
		TextScaled = true,
		TextColor3 = Color3.fromRGB(40, 20, 80),
		ClearTextOnFocus = false,
		Parent = c,
	})
	Kit.corner(box, 14)
	Kit.stroke(box, 3)
	Kit.button(c, "RESGATAR!", GREEN, UDim2.new(0.5, 0, 0, 56), UDim2.new(0.25, 0, 0, 128), function()
		local ok, msg = Remotes.RedeemCode:InvokeServer(box.Text)
		if ok then
			toast("🎉 Código resgatado: " .. msg, GREEN)
			Kit.sound("Reveal", 0.6, 1.3)
			box.Text = ""
		elseif msg then
			toast(msg, RED)
		end
	end)
end

-- ------------------------------------------------------------
-- ÍNDICE
-- ------------------------------------------------------------
builders["Indice"] = function(body)
	clear(body)
	list(body)
	local found = {}
	for _, id in state.index or {} do
		found[id] = true
	end
	local count = #(state.index or {})
	local head = card(body, 50, Color3.fromRGB(40, 25, 80), 0)
	Kit.text(head, "📖 " .. count .. "/" .. #Config.CreatureOrder .. " descobertas  •  +" .. math.floor(count * Config.IndexBonusPerCreature * 100) .. "% de renda", UDim2.new(0.95, 0, 0.7, 0), UDim2.fromScale(0.025, 0.15), GOLD)
	local grid = Kit.new("Frame", { Size = UDim2.new(1, -16, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, BackgroundTransparency = 1, LayoutOrder = 1, Parent = body })
	Kit.new("UIGridLayout", { CellSize = UDim2.fromOffset(130, 160), CellPadding = UDim2.fromOffset(8, 8), HorizontalAlignment = Enum.HorizontalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder, Parent = grid })
	for i, id in Config.CreatureOrder do
		local def = Config.Creatures[id]
		local has = found[id]
		local c = Kit.new("Frame", { BackgroundColor3 = if has then Kit.rarityColor(def.rarity):Lerp(Color3.fromRGB(60, 30, 120), 0.5) else Color3.fromRGB(35, 25, 60), LayoutOrder = i, Parent = grid })
		Kit.corner(c, 14)
		Kit.stroke(c, 3, if has then Kit.rarityColor(def.rarity) else nil)
		local model = CreatureModel.build(id, nil, true)
		if not has then
			for _, d in model:GetDescendants() do
				if d:IsA("BasePart") then
					d.Color = Color3.new(0, 0, 0)
					d.Material = Enum.Material.SmoothPlastic
				elseif d:IsA("ParticleEmitter") or d:IsA("Light") then
					d:Destroy()
				end
			end
		end
		Kit.viewport(c, model, UDim2.new(1, 0, 0, 100), UDim2.fromOffset(0, 4))
		Kit.text(c, if has then def.name else "???", UDim2.new(0.92, 0, 0, 26), UDim2.new(0.04, 0, 0, 104))
		local rt = Kit.text(c, def.rarity, UDim2.new(0.92, 0, 0, 22), UDim2.new(0.04, 0, 0, 132), Kit.rarityColor(def.rarity))
		if Config.Rarities[def.rarity].rainbow then
			Kit.rainbow(rt)
		end
	end
end

-- ------------------------------------------------------------
-- REBIRTH
-- ------------------------------------------------------------
builders["Rebirth"] = function(body)
	clear(body)
	list(body)
	local rebirths = state.rebirths or 0
	local cost = state.rebirthCost or Config.rebirthCost(rebirths)
	local coins = player:GetAttribute("Coins") or 0
	local now = 1 + rebirths * Config.RebirthBonus
	local nextMult = 1 + (rebirths + 1) * Config.RebirthBonus

	local c = card(body, 300, nil, 1)
	Kit.gradient(c, Color3.fromRGB(255, 160, 60), Color3.fromRGB(200, 60, 120))
	local title = Kit.text(c, "♻️ REBIRTH " .. (rebirths + 1), UDim2.new(0.9, 0, 0, 50), UDim2.new(0.05, 0, 0, 10))
	Kit.rainbow(title)
	Kit.text(c, "Renda permanente: x" .. Format.num(now) .. "  ➜  x" .. Format.num(nextMult), UDim2.new(0.9, 0, 0, 34), UDim2.new(0.05, 0, 0, 66), GOLD)
	Kit.text(c, "Reseta moedas, vagas e criaturas comuns.\nVocê MANTÉM Míticos, Secretos e o Índice!", UDim2.new(0.9, 0, 0, 56), UDim2.new(0.05, 0, 0, 104), nil, { TextWrapped = true })

	local barBg = Kit.new("Frame", { Size = UDim2.new(0.8, 0, 0, 34), Position = UDim2.new(0.1, 0, 0, 172), BackgroundColor3 = Color3.fromRGB(30, 15, 60), Parent = c })
	Kit.corner(barBg, 17)
	Kit.stroke(barBg, 3)
	local pct = math.clamp(coins / cost, 0, 1)
	local fill = Kit.new("Frame", { Size = UDim2.fromScale(pct, 1), BackgroundColor3 = GREEN, Parent = barBg })
	Kit.corner(fill, 17)
	Kit.text(barBg, "💰 " .. Format.num(coins) .. " / " .. Format.num(cost), UDim2.fromScale(1, 0.85), UDim2.fromScale(0, 0.075))

	Kit.button(c, if pct >= 1 then "FAZER REBIRTH!" else "AINDA NÃO DÁ", if pct >= 1 then GREEN else GRAY, UDim2.new(0.5, 0, 0, 64), UDim2.new(0.25, 0, 0, 220), function()
		local ok, msg = Remotes.Rebirth:InvokeServer()
		if ok then
			Kit.sound("Reveal", 0.8, 0.8)
			toast("♻️ REBIRTH! Sua renda agora é x" .. Format.num(nextMult) .. " para sempre!", GOLD)
			Panels.close()
		elseif msg then
			toast(msg, RED)
		end
	end)
end

function Panels.init(screen: ScreenGui, sharedState, toastFn)
	gui = screen
	state = sharedState
	toast = toastFn
	makeWindow("Ovos", "🥚 OVOS", Color3.fromRGB(255, 200, 40))
	makeWindow("Loja", "💎 LOJA", Color3.fromRGB(255, 80, 160))
	makeWindow("Diario", "🎁 RECOMPENSA DIÁRIA", Color3.fromRGB(60, 220, 90))
	makeWindow("Codigos", "🔑 CÓDIGOS", Color3.fromRGB(60, 170, 255))
	makeWindow("Indice", "📖 ÍNDICE", Color3.fromRGB(170, 90, 255))
	makeWindow("Rebirth", "♻️ REBIRTH", Color3.fromRGB(255, 140, 40))
end

return Panels
