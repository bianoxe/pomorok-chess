'use strict';

// The colour and symbol mark the bot's moves on the board.
const botLevels = [
  ['Новичок','#087155','M12 22V12Q2 14 2 4Q12 3 12 12Q12 2 23 3Q23 14 12 12Z'],
  ['Очень низкий','#4c730b','M2 11a10 10 0 0 1 20 0v6a3 3 0 0 1-3 3h-3V10h3a7 7 0 0 0-14 0h3v10H5a3 3 0 0 1-3-3Z'],
  ['Низкий','#006e7a','M1 6H23L21 16Q17 21 12 15Q7 21 3 16ZM5 9l1 5h3l1-5ZM14 9l1 5h3l1-5Z'],
  ['Средний','#075dac','M3 20H21V23H3ZM4 17Q5 12 12 9L6 11 2 8 10 3 10 1 15 3Q21 7 20 17Z'],
  ['Высокий','#1b45aa','M4 2H7V6H10V2H14V6H17V2H20V9L17 11V17H7V11L4 9ZM4 20H20V23H4Z'],
  ['Экстра','#9d5401','M1 4Q11 6 13 13Q15 6 23 4L20 10 16 12H20L16 16H13L15 18 12 22 8 16 4 14 8 13 4 11Z'],
  ['Макс','#006694','M12 1 21 9 17 19 12 23 6 19 3 9ZM12 4 9 10 12 20 15 10Z'],
  ['Ультра','#7522ad','M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z'],
  ['Мега-мастер','#a91543','M3 18 1 5 8 10 12 2 16 10 23 5 21 18ZM4 20H20V23H4Z'],
  ['Непобедимый','#be2810','M12 23C-2 21 4 9 6 7Q6 12 9 12Q14 6 10 1Q18 4 17 12L21 8Q25 21 12 23Z']
].map(([name,ink,seal])=>({name,ink,seal}));

function setupDifficulty(panel,still) {
  const slider = panel.querySelector('#bot-level');
  const output = panel.querySelector('.level-readout');
  const rail = panel.querySelector('.level-rail');
  const handle = motion.spring((value,speed)=>{
    rail.style.setProperty('--level',Math.max(0,Math.min(1,value))*100+'%');
    rail.style.setProperty('--tilt',Math.tanh(speed)*9+'deg');
  },1400,68,still);
  let previous;
  function update() {
    const level = slider.valueAsNumber;
    if (previous===level) return;
    const {name} = botLevels[level-1];
    output.value = name;
    output.dataset.level=level+'/10';
    slider.setAttribute('aria-valuetext',name);
    const fraction = (level-1)/(botLevels.length-1);
    if (!previous) {
      handle.snap(fraction);
    } else {
      handle.aim(fraction);
      for (const animation of output.getAnimations()) animation.cancel();
      if (!still()) output.animate([
        {opacity:.65,translate:'0 '+Math.sign(level-previous)*5+'px'},
        {opacity:1,translate:'0 0'}
      ],{duration:170,easing:'ease-out'});
    }
    previous = level;
  }
  slider.addEventListener('input',update);
  slider.addEventListener('change',update);
  update();
}
