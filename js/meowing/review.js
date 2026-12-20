'use strict';

function createReviewer(rules,evaluation,search) {
  const engine=new search.LocalSearch();
  const {materialValue}=evaluation;
  // A rating-independent estimate of expected points, from the mover's side.
  const points=cp=>1/(1+Math.exp(-cp/260));

  function classify(best,played,second,previousLoss,sacrifice) {
    const ceiling=points(best), result=points(played);
    const loss=ceiling-result;
    if (loss<=.02 && result>=.47 && points(second)<.85 && sacrifice) return 'brilliant';
    if (best===played && result>=.45 && result-points(second)>=.15) return 'great';
    if (best===played) return 'best';
    if (previousLoss>=.10 && ceiling>=.68 && result<=.57) return 'miss';
    if (loss<=.02) return 'excellent';
    if (loss<=.05) return 'good';
    if (loss<=.10) return 'inaccuracy';
    if (loss<=.20) return 'mistake';
    return 'blunder';
  }

  // Can the opponent accept the offered piece for a material profit, even
  // allowing for the initial capture and an immediate recapture?
  function offersPiece(pos,move,next) {
    const piece=pos.board[move.from];
    if (rules.isPawn(piece) || rules.isRoyal(piece) || next.board[move.to]!==piece ||
        move.lay || move.wall || move.merge || move.eat || move.shot) return false;
    const cost=materialValue(piece)-(move.captured?materialValue(move.captured):0);
    if (cost<150) return false;
    return rules.legalTransitions(next,true).some(({move:take,next:after})=>{
      if (rules.capturedSquare(next,take)!==move.to) return false;
      const captor=after.board[take.to];
      if (!captor || captor[0]!==next.turn || rules.isRoyal(captor) || cost-materialValue(captor)>=150) return true;
      return !rules.legalMoves(after).some(reply=>rules.capturedSquare(after,reply)===take.to);
    });
  }

  function review({pos,move,history,previousLoss=0}) {
    const forced=rules.legalMoves(pos).length===1;
    // Search scores are relative to the mover. Store them from White's perspective.
    const sign=pos.turn==='w'?1:-1;
    const next=rules.makeMove(pos,move);
    if (rules.inCheck(next) && !rules.hasLegalMove(next)) {
      return {kind:forced?'forced':'best',loss:0,score:sign*99999};
    }
    const {lines,played,depth}=engine.find(pos,{history,includeMove:rules.moveToUci(move),
      candidates:2,maxDepth:3,movetime:280});
    let score=played.value;
    // A shallow search limited to captures can miss a quiet mating reply.
    if (depth<2 && rules.legalTransitions(next).some(({next:p})=>rules.inCheck(p) && !rules.hasLegalMove(p))) {
      score=-99998;
    }
    if (forced) return {kind:'forced',loss:0,score:sign*score};
    const best=lines[0].value, second=lines[1].value;
    const loss=points(best)-points(score);
    const sacrifice=depth>=1 && loss<=.02 && offersPiece(pos,move,next);
    return {kind:classify(best,score,second,previousLoss,sacrifice),loss,score:sign*score};
  }
  return {review,classify};
}

function startReviewer() {
  const source=[
    "'use strict';",createRules,createEvaluation,createSearch,createReviewer,
    'const rules=createRules(), evaluation=createEvaluation(rules);',
    'const reviewer=createReviewer(rules,evaluation,createSearch(rules,evaluation));',
    'onmessage=event=>postMessage(reviewer.review(event.data));'
  ].join('\n');
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  try {return new Worker(url,{name:'Move review'})}
  finally {URL.revokeObjectURL(url)}
}

if (typeof module!=='undefined') module.exports=createReviewer;
