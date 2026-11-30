# atalhos do projeto — rode "make" para ver a lista
# no windows: instale com "winget install ezwinports.make" (ou use os comandos do README)

.DEFAULT_GOAL := help

help: ## mostra os comandos disponíveis
	@node -e "require('fs').readFileSync('Makefile','utf8').split('\n').filter(l=>/^[a-z-]+:.*##/.test(l)).forEach(l=>{const[n,d]=l.split(/:.*## /);console.log(n.padEnd(12),d)})"

setup: ## cria o .env com um JWT_SECRET aleatório
	node infra/scripts/setup-env.mjs

up: setup ## sobe tudo (nginx + 3 réplicas + postgres + redis) em localhost:8080
	docker compose up -d --build

down: ## derruba os containers
	docker compose down

reset: ## apaga o banco e sobe de novo do zero (com seed)
	docker compose down -v
	docker compose up -d --build

ps: ## status dos containers
	docker compose ps

logs: ## acompanha os logs da api
	docker compose logs -f api

lb: ## mostra a distribuição das requisições entre as réplicas
	node infra/scripts/demo-load-balancing.mjs

smoke: ## testa a stack rodando (login, papéis, cache, load balancing...)
	node infra/scripts/smoke-test.mjs

install: ## instala as dependências do backend e do frontend
	cd backend && npm install
	cd frontend && npm install

dev: ## api local com hot reload (banco e redis no docker)
	docker compose up -d postgres redis
	cd backend && npm run db:deploy && npm run db:seed && npm run dev

test: ## typecheck, lint e testes do backend + typecheck do frontend
	cd backend && npm run typecheck && npm run lint && npm test
	cd frontend && npm run typecheck

front: ## compila o frontend (src/app.ts -> public/app.js)
	cd frontend && npm run build

.PHONY: help setup up down reset ps logs lb smoke install dev test front
