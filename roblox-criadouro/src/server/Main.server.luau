-- ============================================================
--  CRIADOURO CAÓTICO — servidor
-- ============================================================
local Players = game:GetService("Players")

local Config = require(game:GetService("ReplicatedStorage").Shared.Config)

local Remotes = require(script.Parent.Remotes)
local World = require(script.Parent.World)
local DataService = require(script.Parent.DataService)
local PlotService = require(script.Parent.PlotService)
local Economy = require(script.Parent.EconomyService)
local Steal = require(script.Parent.StealService)
local Shop = require(script.Parent.ShopService)
local Weather = require(script.Parent.WeatherService)
local Leaderboard = require(script.Parent.LeaderboardService)

local built = World.build()

local ctx = {
	World = World,
	Plots = PlotService,
	Economy = Economy,
	Steal = Steal,
	Shop = Shop,
	Weather = Weather,
	Remotes = Remotes,
}

PlotService.init(ctx, built.plots)
Economy.init(ctx)
Steal.init(ctx)
Shop.init(ctx)
Weather.init(ctx)
Leaderboard.init(built.leaderboard)

local ready: { [Player]: boolean } = {}

local function setupCharacter(player: Player, char: Model)
	local hum = char:WaitForChild("Humanoid", 10) :: Humanoid?
	if hum then
		hum.WalkSpeed = Config.NormalWalkSpeed
		hum.JumpPower = 55
	end
	-- espera os dados carregarem para mandar para a base
	local t = 0
	while not ready[player] and t < 15 and player.Parent do
		t += task.wait(0.2)
	end
	if char.Parent then
		task.wait(0.1)
		PlotService.teleportHome(player)
	end
end

local function onPlayerAdded(player: Player)
	player.CharacterAdded:Connect(function(char)
		setupCharacter(player, char)
	end)

	DataService.load(player)
	if not player.Parent then
		DataService.release(player)
		return
	end
	Shop.loadPasses(player)
	local plot = PlotService.assign(player)
	if not plot then
		player:Kick("Servidor cheio! Entre de novo para cair em outro servidor 🙂")
		return
	end
	Steal.onJoin(player)
	Economy.onJoin(player)
	PlotService.render(player)
	Economy.refresh(player)
	ready[player] = true
	if player.Character then
		task.spawn(PlotService.teleportHome, player)
	end
end

Players.PlayerAdded:Connect(onPlayerAdded)
for _, p in Players:GetPlayers() do
	task.spawn(onPlayerAdded, p)
end

Players.PlayerRemoving:Connect(function(player)
	ready[player] = nil
	Steal.cancelFor(player)
	PlotService.release(player)
	DataService.release(player)
	Shop.release(player)
end)

game:BindToClose(function()
	local pending = 0
	for _, player in Players:GetPlayers() do
		pending += 1
		task.spawn(function()
			DataService.save(player)
			pending -= 1
		end)
	end
	local t = 0
	while pending > 0 and t < 25 do
		t += task.wait(0.5)
	end
end)

print("[Criadouro Caótico] servidor pronto!")
