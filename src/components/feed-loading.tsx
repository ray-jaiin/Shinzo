export function FeedLoading({label,plans=false}:{label:string;plans?:boolean}){
  return <div className="feed-loading" role="status">
    <div className="load-label"><span aria-hidden="true"/>{label}</div>
    <div aria-hidden="true" className={plans?"load-plans":"load-rows"}>
      {[0,1,2].map(i=><div className="load-row" key={i}>
        <span/><span/><span/><span/><span/>
      </div>)}
    </div>
  </div>;
}
