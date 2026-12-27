'use strict';

// Start during a real gesture, even when a game opens via a dialog or a deep link.
const gameAudio=(()=>{
  let context,output,speech;
  const players=new Map();
  function connect(player) {
    // file: media can be played directly but Web Audio may silence it for CORS.
    if (!speech || location.protocol==='file:') return;
    try { context.createMediaElementSource(player).connect(speech) } catch {}
  }
  function voice(role) {
    if (!players.has(role)) {
      const player=new Audio();
      player.playsInline=true;
      players.set(role,player);
      connect(player);
    }
    return players.get(role);
  }
  function restore(allowHidden=false) {
    if ((allowHidden===true || !document.hidden) && context && context.state!=='running') context.resume().catch(()=>{});
  }
  function unlock(event) {
    if (!event.isTrusted || document.hidden || window.replayView) return;
    if (context) return restore();
    try { if (navigator.audioSession) navigator.audioSession.type='playback' } catch {}
    const AudioEngine=window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    try { context=new AudioEngine({latencyHint:'interactive'}) } catch { return }
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-5;
    limiter.knee.value=2;
    limiter.ratio.value=16;
    limiter.attack.value=.001;
    limiter.release.value=.12;
    limiter.connect(context.destination);
    output=context.createGain();
    output.gain.value=2.8;
    output.connect(limiter);
    speech=context.createGain();
    speech.gain.value=1.8;
    speech.connect(limiter);
    players.forEach(connect);
    restore();
    // WebKit grants playback permission per media element. Prime the same
    // players the delayed tutorial and the practice replies will reuse.
    if (navigator.maxTouchPoints && /Apple/.test(navigator.vendor)) {
      for (const role of ['intro','film','practice']) {
        const player=voice(role);
        if (player.getAttribute('src')) continue;
        player.src='data:audio/wav;base64,UklGRqQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YYAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
        player.play().catch(()=>{});
      }
    }
  }
  for (const type of ['pointerup','touchend','click','keydown'])
    window.addEventListener(type,unlock,{capture:true,passive:true});
  document.addEventListener('visibilitychange',restore);
  window.addEventListener('focus',restore);
  return {voice,restore,suspend(){context?.suspend().catch(()=>{})},
    get context(){return context},get output(){return output}};
})();

// A struck wooden body plus short, slightly inharmonic overtones.
function createGameSound() {
  // Public domain recording by alys, trimmed from commons.wikimedia.org/wiki/File:Medium_rooster_crowing.ogg
  const crow=new Audio('assets/sound/rooster.mp3');
  crow.preload='none';
  let recording,noise,prepared=false;
  crow.volume=.64;
  const voices=new Set();
  crow.preservesPitch=false;
  document.addEventListener('visibilitychange',()=>{if (document.hidden) crow.pause()});
  return (kind,side,level,gain=1)=>{
    if (kind==='silence') {
      crow.pause();
      for (const source of voices) source.stop();
      voices.clear();
      return;
    }
    const {context:audio,output}=gameAudio;
    const onlineAlert=kind==='match-found' || kind==='online-move';
    if (!audio || (document.hidden && !onlineAlert)) return;
    gameAudio.restore(onlineAlert);
    if (!prepared && !onlineAlert) {
      prepared=true;
      // A delayed HTMLMediaElement.play can lose the original tap's permission.
      if (location.protocol!=='file:') {
        fetch(crow.src).then(r=>r.arrayBuffer()).then(bytes=>audio.decodeAudioData(bytes))
          .then(buffer=>{recording=buffer}).catch(()=>{/* Use the media element below. */});
      }
    }
    if (kind==='merge') {
      const rate=level===2 ? 1.13 : .96;
      if (recording) {
        const source=audio.createBufferSource(), volume=audio.createGain();
        source.buffer=recording;
        source.playbackRate.value=rate;
        volume.gain.value=crow.volume;
        source.connect(volume).connect(output);
        source.onended=()=>voices.delete(source);
        voices.add(source);
        source.start();
      } else {
        crow.currentTime=0;
        crow.playbackRate=rate;
        crow.play().catch(()=>{});
      }
    }
    const start=audio.currentTime;
    function note(pitch,level,duration,delay=0,bend=1) {
      const t=start+delay;
      const voice=audio.createOscillator(), env=audio.createGain();
      voice.frequency.setValueAtTime(pitch*bend,t);
      voice.frequency.exponentialRampToValueAtTime(pitch,t+.024);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(level*1.65*gain,t+.0025);
      env.gain.exponentialRampToValueAtTime(.0001,t+duration);
      voice.connect(env).connect(output);
      voices.add(voice);
      voice.onended=()=>voices.delete(voice);
      voice.start(t);
      voice.stop(t+duration+.005);
    }
    function tap(hz,gain,at=0) {
      note(hz,gain,.125,at,1.28);
      note(hz*1.59,gain*.52,.094,at,.92);
      note(hz*3.82,gain*.29,.039,at,1.16);
      note(hz*7.34,gain*.095,.019,at);
    }
    if (kind==='match-found') {
      note(494,.1,.26);
      note(659,.084,.32,.1);
      return;
    }
    if (kind==='online-move') {
      tap(side==='w'?352:277,.14);
      return;
    }
    function rustle(from,to,duration,volume) {
      if (!noise) {
        noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
        const data=noise.getChannelData(0);
        for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      }
      const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), env=audio.createGain();
      source.buffer=noise;
      filter.type='bandpass';
      filter.frequency.setValueAtTime(from,start);
      filter.frequency.exponentialRampToValueAtTime(to,start+duration);
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(volume*gain,start+duration*.24);
      env.gain.exponentialRampToValueAtTime(.001,start+duration);
      source.connect(filter).connect(env).connect(output);
      voices.add(source);
      source.onended=()=>voices.delete(source);
      source.start(start,Math.random()*(1-duration),duration);
    }
    if (kind==='pass') {
      rustle(440,4100,.19,.21);
      note(740,.037,.14,.035,.46);
      note(1130,.024,.18,.09,.76);
    } else if (kind==='gulp') {
      rustle(2600,330,.18,.18);
      note(245,.078,.16,.01,2.8);
      tap(156,.096,.12);
      note(111,.06,.21,.154,1.76);
    } else if (kind==='relay') {
      note(523,.055,.16,0,1.3);
      note(784,.055,.22,.064,1.2);
      note(1047,.044,.31,.125);
    } else if (kind==='jelly') {
      note(478,.06,.14,0,1.78);
      note(720,.042,.17,.082,1.47);
    } else if (kind==='ignite') {
      rustle(360,3600,.38,.28);
      note(390,.038,.26,.077,.5);
    } else if (kind==='blast') {
      rustle(1700,220,.26,.37);
      tap(136,.17);
      note(81,.16,.24,0,2.3);
      if (level) {
        note(1047,.042,.22,.074,.8);
        note(1319,.037,.22,.14,.86);
        note(1568,.032,.27,.204,.88);
      }
    } else if (kind==='fall') {
      rustle(3900,580,.4,.28);
      note(315,.036,.38,0,3.4);
    } else if (kind==='brick') {
      tap(157,.19);
      note(83,.13,.21,0,1.9);
      tap(257,.092,.295);
      tap(371,.049,.44);
    } else if (kind==='pop') {
      rustle(1600,6600,.13,.28);
      note(930,.12,.13,0,.27);
      note(1490,.065,.19,.044,.64);
    } else if (kind==='joker') {
      note(880,.053,.19);
      note(1320,.046,.22,.055);
      note(1760,.026,.19,.093);
    } else if (kind==='svetogor') {
      tap(206,.145);
      note(615,.061,.32,0,.92);
      note(927,.035,.26,.025);
    }
    const hz=side==='w'?352:277;
    if (['move','take','castle','promo','check'].includes(kind)) {
      if (kind==='take') tap(hz*.63,.125);
      tap(hz,.106,kind==='take'?.042:0);
      if (kind==='castle') tap(hz*.75,.092,.085);
    }
    const motifs={check:[660,880],promo:[494,740,988],win:[440,554,659,880],
      loss:[440,370,294],draw:[440,330,440],start:[330,494],low:[587,587]};
    motifs[kind]?.forEach((pitch,i)=>{
      const t=.032+i*(kind==='promo'?.058:.096);
      note(pitch,.038,.36,t);
      note(pitch*2.006,.009,.19,t);
    });
  };
}
