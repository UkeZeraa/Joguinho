-- Cria todos os RemoteEvents/RemoteFunctions em ReplicatedStorage.Remotes
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local folder = Instance.new("Folder")
folder.Name = "Remotes"

local EVENTS = {
	"Notify", -- (texto, cor?) toast para um jogador
	"Announce", -- (texto, raridade/cor, grande?) faixa para o servidor
	"Hatched", -- (resultados) animação de chocar
	"Sync", -- (tabela de estado) dados que não são atributos
	"FloatText", -- (posição, texto, cor) número subindo no mundo
	"Popup", -- (titulo, texto) janela (ex.: ganhos offline)
	"Stolen", -- (texto) alerta vermelho de roubo
}
local FUNCTIONS = {
	"BuyEgg", "UpgradeSlot", "Rebirth", "RedeemCode", "ClaimDaily", "LockBase",
}

local Remotes = {}

for _, name in EVENTS do
	local e = Instance.new("RemoteEvent")
	e.Name = name
	e.Parent = folder
	Remotes[name] = e
end
for _, name in FUNCTIONS do
	local f = Instance.new("RemoteFunction")
	f.Name = name
	f.Parent = folder
	Remotes[name] = f
end

folder.Parent = ReplicatedStorage

return Remotes
