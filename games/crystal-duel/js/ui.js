import {HOTBAR} from "./items.js";

export class UI {
  constructor() {
    this.hud = document.querySelector("#hud");
    this.bar = document.querySelector("#hotbar");
    this.noticeEl = document.querySelector("#notice");
    this.health = document.querySelector("#health");
    this.enemyName = document.querySelector("#enemy-name");
    this.enemyLevel = document.querySelector("#enemy-level");
    this.enemyFill = document.querySelector("#enemy-health-fill");
    this.enemyText = document.querySelector("#enemy-health-text");
    this.staminaFill = document.querySelector("#stamina-fill");
    this.staminaText = document.querySelector("#stamina-text");
    this.renderBar(0);
  }

  show() { this.hud.classList.remove("hidden"); }
  hide() { this.hud.classList.add("hidden"); }

  renderBar(active) {
    this.bar.innerHTML = HOTBAR.map((item, index) =>
      '<div class="slot ' + (index === active ? 'active' : '') + '" data-slot="' + index + '" role="button" aria-label="' + item.label + '">' +
      '<small>' + (index + 1) + '</small>' + item.icon + '<em>' + item.label + '</em></div>'
    ).join("");
  }

  notice(message) {
    this.noticeEl.textContent = message;
    this.noticeEl.classList.add("show");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.noticeEl.classList.remove("show"), 1700);
  }

  update(player) {
    const full = Math.ceil(player.hp / 2);
    this.health.textContent = "♥ ".repeat(full) + "♡ ".repeat(10 - full);
    document.querySelector("#coords").textContent =
      "X " + player.position.x.toFixed(1) + " · Z " + player.position.z.toFixed(1);
    const supply=document.querySelector("#supply-text");
    if(supply)supply.textContent="✧ "+player.crystals+"  ✚ "+player.apples+"  ◈ "+player.totems+"  ◉ "+player.pearls+(player.usingItem?"  · ESSEN "+Math.ceil(player.usingItem.time*10)/10+"s":"");
  }

  updateOpponent(bot) {
    if (!bot) return;
    this.enemyName.textContent = bot.profile.name;
    this.enemyLevel.textContent = bot.profile.elo + " ELO";
    const ratio = Math.max(0, Math.min(1, bot.hp / bot.maxHp));
    this.enemyFill.style.width = (ratio * 100) + "%";
    this.enemyText.textContent = Math.max(0, bot.hp) + " / " + bot.maxHp;
    this.enemyFill.classList.toggle("low", ratio <= .3);
  }

  updateAbilities(player) {
    if (!this.staminaFill || !this.staminaText) return;
    const value = Math.max(0, Math.min(100, player.stamina));
    this.staminaFill.style.width = value + "%";
    this.staminaText.textContent = Math.round(value) + "%";
    this.staminaFill.classList.toggle("low", value < 28);
    this.staminaFill.classList.toggle("parry", player.parryTime > 0);
  }

  updateStats(save) {
    const wallet = document.querySelector("#menu-wallet");
    const record = document.querySelector("#menu-record");
    if (wallet) wallet.textContent = save.coins + " Kristalle";
    if (record) record.textContent = save.wins + " Siege · " + save.losses + " Niederlagen";
  }
}
