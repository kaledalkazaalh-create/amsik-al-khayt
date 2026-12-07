"use strict";

globalThis.ThreadScoring = (() => {
  const {fields, answers, preference} = ThreadData;
  const activities = fields.flatMap(field => field.activities.map((activity, i) => ({...activity, id:`${field.id}-${i}`, field:field.id})));
  const items = [...activities, preference];
  const byId = new Map(items.map(item => [item.id,item]));
  const validRating = (value, id) => Number.isInteger(value) && value >= 1 &&
    value <= (id === preference.id ? preference.choices.length : answers.length);

  function shuffled(list, random) {
    const copy = [...list];
    for (let i=copy.length-1;i>0;i--) {
      const j = Math.floor(random()*(i+1));
      [copy[i],copy[j]] = [copy[j],copy[i]];
    }
    return copy;
  }

  function order(random=Math.random) {
    const ids = fields.map(field => field.id);
    const first = shuffled(ids,random);
    const second = shuffled(ids,random);
    if (second[0] === first.at(-1)) second.push(second.shift());
    return [...first.map(field => `${field}-0`), ...second.map(field => `${field}-1`), preference.id];
  }

  function validOrder(ids) {
    return Array.isArray(ids) && ids.length === items.length && new Set(ids).size === items.length &&
      ids.at(-1) === preference.id &&
      ids.slice(0,-1).every((id,i) => {
        const field = byId.get(id)?.field;
        return field && id === `${field}-${Math.floor(i / fields.length)}` &&
          field !== byId.get(ids[i-1])?.field;
      });
  }

  function score(responses) {
    if (!responses || !items.every(item => validRating(responses[item.id], item.id))) {
      throw new TypeError("All questions require a valid response");
    }
    const scores = fields.map((field,index) => {
      const rated = activities.filter(item => item.field === field.id)
        .map(item => ({...item,value:responses[item.id]}));
      const total = rated.reduce((sum,item) => sum+item.value,0);
      const favorites = rated.filter(item => item.value === 5).length;
      const reasons = rated.filter(item => item.value >= 4).sort((a,b) => b.value-a.value).slice(0,2);
      return {...field,index,total,average:total/rated.length,favorites,reasons};
    });
    const preferred = fields[responses[preference.id] - 1]?.id;
    const ranking = [...scores].sort((a,b) => b.average-a.average ||
      Number(b.id === preferred)-Number(a.id === preferred) || b.favorites-a.favorites || a.index-b.index);
    const [first,second] = ranking;
    const status = first.average <= 3 ? "unclear" : first.average-second.average <= .5 ? "close" : null;
    return {scores,suggestions:[first,second],status,preferred};
  }

  return {items,activities,byId,order,validOrder,validRating,score};
})();
