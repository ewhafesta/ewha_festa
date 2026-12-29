/* New festival categories, shared by public notices and the admin editor.
   Legacy labels are preserved in the database; only a clear single festival in
   the title maps to that festival, otherwise the old notice is shown as 상시. */
(function(){
  "use strict";
  const values=Object.freeze(["개화제","대동제","잔향제","상시"]);
  function forPost(post){
    if(values.includes(post?.type))return post.type;
    const title=String(post?.title??"");
    const festivals=values.slice(0,3).filter(name=>title.includes(name));
    return festivals.length===1?festivals[0]:"상시";
  }
  window.EwhaCategories=Object.freeze({values,forPost});
})();
