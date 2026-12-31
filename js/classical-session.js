export class DuetSession {
  constructor(cards, review=false) {
    this.cards=cards;
    this.review=review;
    this.index=0;
    this.score=0;
    this.skipped=0;
    this.resetCard();
  }
  get current() { return this.cards[this.index]; }
  get finished() { return this.index===this.cards.length; }
  resetCard() {
    this.selected={};
    this.errors={low:0,high:0};
    this.outcome=null;
  }
  choose(position) {
    if(this.finished || this.outcome) return;
    if(!position) return this.complete(true);
    const side=position.string>=4?'low':'high';
    if(this.selected[side]) return;
    const picks={...this.selected,[side]:position};
    const valid=this.current.options.some(pair=>Object.entries(picks).every(([part,p])=>
      pair[part].string===p.string && pair[part].fret===p.fret));
    if(!valid) {
      this.errors[side]++;
      return {wrong:side};
    }
    this.selected=picks;
    return picks.low && picks.high ? this.complete(false) : {locked:side};
  }
  complete(skipped) {
    const clean=!skipped && !this.errors.low && !this.errors.high;
    if(clean) this.score++;
    if(skipped) this.skipped++;
    this.outcome={clean,skipped,errors:this.errors};
    return this.outcome;
  }
  advance() {
    if(!this.outcome) return;
    this.index++;
    this.resetCard();
  }
}

// 只在一题结算时调用，末题结算即保存通过状态，回炉不授予通关。
export function recordDuet(data, session) {
  const {current, outcome}=session;
  if(!outcome || outcome.recorded) return false;
  outcome.recorded=true;
  const row=data.pairs[current.id] ||= {attempts:0,misses:0,low:0,high:0,streak:0,skips:0};
  row.attempts++;
  row.low+=outcome.errors.low;
  row.high+=outcome.errors.high;
  row.skips+=Number(outcome.skipped);
  row.misses+=Number(!outcome.clean);
  row.streak=outcome.clean?row.streak+1:0;
  row.pending=row.misses>0 && row.streak<2;
  // Score each independent ten-target batch once. Never pass on a partial batch.
  if(session.index%10===0)session.batchScore=0;
  if(outcome.clean)session.batchScore++;
  if(!session.review && session.index%10===9) {
    const key=data.keys[current.key.id] ||= {groups:0,best:0};
    key.groups++;
    key.last=session.batchScore;
    key.best=Math.max(key.best,session.batchScore);
    key.passed=key.best>=8;
  }
  return true;
}
