-- Placar global (todos os servidores): quem já ganhou mais moedas.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")

local Shared = game:GetService("ReplicatedStorage").Shared
local Format = require(Shared.Format)

local DataService = require(script.Parent.DataService)

local Leaderboard = {}

local store: OrderedDataStore? = nil
pcall(function()
	store = DataStoreService:GetOrderedDataStore("CriadouroTop_v1")
end)

local names: { [number]: string } = {}
local MEDALS = { "🥇", "🥈", "🥉" }

local function nameOf(userId: number): string
	if names[userId] then
		return names[userId]
	end
	local ok, name = pcall(function()
		return Players:GetNameFromUserIdAsync(userId)
	end)
	names[userId] = if ok then name else ("#" .. userId)
	return names[userId]
end

local function draw(list: Frame, entries: { { userId: number, value: number } })
	for _, c in list:GetChildren() do
		if c:IsA("TextLabel") then
			c:Destroy()
		end
	end
	for i, e in entries do
		local t = Instance.new("TextLabel")
		t.LayoutOrder = i
		t.BackgroundTransparency = 0.3
		t.BackgroundColor3 = if i <= 3 then Color3.fromRGB(255, 200, 40) else Color3.fromRGB(90, 60, 170)
		t.Size = UDim2.fromScale(1, 0.088)
		t.Font = Enum.Font.FredokaOne
		t.TextScaled = true
		t.TextColor3 = Color3.new(1, 1, 1)
		t.TextStrokeTransparency = 0
		t.Text = (MEDALS[i] or ("#" .. i)) .. "  " .. nameOf(e.userId) .. "  —  💰 " .. Format.num(e.value)
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(0.3, 0)
		corner.Parent = t
		t.Parent = list
	end
end

function Leaderboard.init(list: Frame)
	task.spawn(function()
		task.wait(10)
		while true do
			if store then
				for _, player in Players:GetPlayers() do
					local profile = DataService.get(player)
					if profile then
						pcall(function()
							store:SetAsync("p_" .. player.UserId, math.floor(math.min(profile.totalEarned, 9e18)))
						end)
					end
				end
				local ok, pages = pcall(function()
					return store:GetSortedAsync(false, 10)
				end)
				if ok then
					local entries = {}
					for _, item in pages:GetCurrentPage() do
						local id = tonumber(string.sub(item.key, 3))
						if id then
							table.insert(entries, { userId = id, value = item.value })
						end
					end
					draw(list, entries)
				end
			else
				-- sem DataStore (Studio sem API): mostra só quem está no servidor
				local entries = {}
				for player, profile in DataService.all() do
					table.insert(entries, { userId = player.UserId, value = profile.totalEarned })
				end
				table.sort(entries, function(a, b)
					return a.value > b.value
				end)
				draw(list, entries)
			end
			task.wait(120)
		end
	end)
end

return Leaderboard
