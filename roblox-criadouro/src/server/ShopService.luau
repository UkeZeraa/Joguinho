-- Robux: passes (compra única) e produtos (compra repetível).
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Shared = game:GetService("ReplicatedStorage").Shared
local Config = require(Shared.Config)
local Format = require(Shared.Format)

local DataService = require(script.Parent.DataService)
local Remotes = require(script.Parent.Remotes)

local Shop = {}

local ctx: any
local owned: { [Player]: { [string]: boolean } } = {}

function Shop.owns(player: Player, key: string): boolean
	local set = owned[player]
	return set ~= nil and set[key] == true
end

function Shop.loadPasses(player: Player)
	local set = {}
	owned[player] = set
	for key, pass in Config.GamePasses do
		if RunService:IsStudio() and Config.StudioOwnsAllPasses then
			set[key] = true
		elseif pass.id ~= 0 then
			local ok, has = pcall(function()
				return MarketplaceService:UserOwnsGamePassAsync(player.UserId, pass.id)
			end)
			set[key] = ok and has == true
		end
	end
end

function Shop.promptProduct(player: Player, key: string)
	local product = Config.Products[key]
	if product and product.id ~= 0 then
		MarketplaceService:PromptProductPurchase(player, product.id)
	else
		ctx.Economy.notify(player, "Essa compra ainda não foi configurada (ID = 0).", Color3.fromRGB(255, 200, 60))
	end
end

MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, passId, purchased)
	if not purchased then
		return
	end
	for key, pass in Config.GamePasses do
		if pass.id == passId then
			owned[player] = owned[player] or {}
			owned[player][key] = true
			ctx.Economy.notify(player, "Obrigado! " .. pass.name .. " ativado! 🎉", Color3.fromRGB(90, 255, 140))
			Remotes.Announce:FireAllClients("💎 " .. player.DisplayName .. " comprou " .. pass.name .. "!", "Épico", false)
			ctx.Plots.render(player)
			ctx.Economy.refresh(player)
		end
	end
end)

-- Cada produto: o que acontece quando a compra passa
local handlers: { [string]: (Player) -> boolean } = {
	ServerLuck = function(player)
		ctx.Weather.addServerLuck(player, Config.ServerLuckDuration)
		return true
	end,
	RainbowEgg = function(player)
		if ctx.Economy.freeSlots(player) > 0 then
			local ok = ctx.Economy.openEggs(player, "arcoiris", 1, true)
			if ok then
				return true
			end
		end
		ctx.Economy.giveFreeEgg(player, "arcoiris", 1)
		ctx.Economy.notify(player, "Base cheia! O Ovo Arco-Íris ficou guardado no menu de Ovos.", Color3.fromRGB(255, 200, 60))
		return true
	end,
	Lock10 = function(player)
		ctx.Steal.lock(player, 600, true)
		return true
	end,
	CoinsSmall = function(player)
		local amount = math.max(5000, (player:GetAttribute("Income") or 0) * 600)
		ctx.Economy.addCoins(player, amount)
		ctx.Economy.notify(player, "+💰 " .. Format.num(amount) .. "!", Color3.fromRGB(255, 235, 60))
		return true
	end,
	CoinsBig = function(player)
		local amount = math.max(50000, (player:GetAttribute("Income") or 0) * 3600)
		ctx.Economy.addCoins(player, amount)
		ctx.Economy.notify(player, "+💰 " .. Format.num(amount) .. "!", Color3.fromRGB(255, 235, 60))
		return true
	end,
}

MarketplaceService.ProcessReceipt = function(info)
	local player = Players:GetPlayerByUserId(info.PlayerId)
	local profile = player and DataService.get(player)
	if not player or not profile then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local receiptId = tostring(info.PurchaseId)
	if table.find(profile.receipts, receiptId) then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end
	for key, product in Config.Products do
		if product.id == info.ProductId and handlers[key] then
			local ok, granted = pcall(handlers[key], player)
			if ok and granted then
				table.insert(profile.receipts, receiptId)
				while #profile.receipts > 50 do
					table.remove(profile.receipts, 1)
				end
				task.spawn(DataService.save, player)
				return Enum.ProductPurchaseDecision.PurchaseGranted
			end
			warn("[Loja] falha ao entregar", key, granted)
			return Enum.ProductPurchaseDecision.NotProcessedYet
		end
	end
	return Enum.ProductPurchaseDecision.NotProcessedYet
end

function Shop.release(player: Player)
	owned[player] = nil
end

function Shop.init(context)
	ctx = context
end

return Shop
