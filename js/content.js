// Coaching content for a modern Standard Southern British (SSB) target accent.
// IPA uses British conventions: /r/ for the approximant, /əʊ/ for GOAT, no post-vowel R.
// Every word listed in LEX can be broken into sounds; other words are scored as whole words only.

export const MULTI = ['tʃ','dʒ','aɪ','eɪ','ɔɪ','əʊ','aʊ','ɪə','eə','ʊə','iː','uː','ɑː','ɔː','ɜː'];

export function phonemes(ipa) {
  const s = ipa.replace(/[ˈˌ.\/]/g, '').replace(/\s+/g, '');
  const out = [];
  for (let i = 0; i < s.length;) {
    const m = MULTI.find(p => s.startsWith(p, i));
    if (m) { out.push(m); i += m.length; } else { out.push(s[i]); i++; }
  }
  return out;
}

// word -> British IPA (stress marks kept for display)
export const LEX = {
  // function words (weak forms where they are normally weak)
  'the':'ðə','a':'ə','an':'ən','of':'əv','to':'tə','and':'ənd','for':'fə','at':'ət','can':'kən','from':'frəm',
  'was':'wəz','were':'wə','are':'ə','some':'səm','has':'həz','have':'həv','them':'ðəm','than':'ðən','as':'əz',
  'this':'ðɪs','that':'ðæt','these':'ðiːz','those':'ðəʊz','there':'ðeə','their':'ðeə','then':'ðen','with':'wɪð',
  'other':'ˈʌðə','another':'əˈnʌðə','either':'ˈaɪðə','together':'təˈɡeðə','without':'wɪˈðaʊt','although':'ɔːlˈðəʊ',
  // R
  'right':'raɪt','red':'red','run':'rʌn','road':'rəʊd','river':'ˈrɪvə','rain':'reɪn','raster':'ˈræstə','range':'reɪndʒ',
  'ruth':'ruːθ','reference':'ˈrefrəns','rather':'ˈrɑːðə','really':'ˈrɪəli','result':'rɪˈzʌlt','region':'ˈriːdʒən',
  'three':'θriː','tree':'triː','green':'ɡriːn','grid':'ɡrɪd','bridge':'brɪdʒ','process':'ˈprəʊses','project':'ˈprɒdʒekt',
  'problem':'ˈprɒbləm','precise':'prɪˈsaɪs','processed':'ˈprəʊsest','drawings':'ˈdrɔːɪŋz','structure':'ˈstrʌktʃə',
  'very':'ˈveri','sorry':'ˈsɒri','around':'əˈraʊnd','arrived':'əˈraɪvd','area':'ˈeəriə','direction':'dəˈrekʃn',
  'original':'əˈrɪdʒənl','correct':'kəˈrekt','arrow':'ˈærəʊ','terrain':'təˈreɪn','error':'ˈerə','every':'ˈevri',
  'surprisingly':'səˈpraɪzɪŋli','tripod':'ˈtraɪpɒd','metric':'ˈmetrɪk','accurate':'ˈækjərət',
  // non-rhotic
  'car':'kɑː','far':'fɑː','hard':'hɑːd','start':'stɑːt','started':'ˈstɑːtɪd','partners':'ˈpɑːtnəz','four':'fɔː',
  'more':'mɔː','north':'nɔːθ','floor':'flɔː','sure':'ʃɔː','work':'wɜːk','first':'fɜːst','third':'θɜːd','world':'wɜːld',
  'learn':'lɜːn','earth':'ɜːθ','word':'wɜːd','turn':'tɜːn','term':'tɜːm','surface':'ˈsɜːfɪs','version':'ˈvɜːʃn',
  'thirty':'ˈθɜːti','water':'ˈwɔːtə','better':'ˈbetə','after':'ˈɑːftə','paper':'ˈpeɪpə','scanner':'ˈskænə',
  'laser':'ˈleɪzə','sensor':'ˈsensə','computer':'kəmˈpjuːtə','teacher':'ˈtiːtʃə','near':'nɪə','here':'hɪə',
  'where':'weə','square':'skweə','compared':'kəmˈpeəd','air':'eə','careful':'ˈkeəfl','heart':'hɑːt','park':'pɑːk',
  'chart':'tʃɑːt','modern':'ˈmɒdn','order':'ˈɔːdə','course':'kɔːs','source':'sɔːs','board':'bɔːd',
  // TH
  'think':'θɪŋk','thought':'θɔːt','thing':'θɪŋ','thank':'θæŋk','thousand':'ˈθaʊznd','theory':'ˈθɪəri','method':'ˈmeθəd',
  'both':'bəʊθ','mouth':'maʊθ','month':'mʌnθ','path':'pɑːθ','depth':'depθ','length':'leŋθ','width':'wɪdθ',
  'growth':'ɡrəʊθ','fifth':'fɪfθ','thin':'θɪn','thick':'θɪk','throw':'θrəʊ','thermal':'ˈθɜːml','threshold':'ˈθreʃhəʊld',
  'weather':'ˈweðə','whether':'ˈweðə','father':'ˈfɑːðə','mother':'ˈmʌðə','brother':'ˈbrʌðə','smooth':'smuːð',
  'breathe':'briːð','further':'ˈfɜːðə','though':'ðəʊ','they':'ðeɪ','then':'ðen',
  'tin':'tɪn','sin':'sɪn','sink':'sɪŋk','tank':'tæŋk','dare':'deə','day':'deɪ','zen':'zen','dough':'dəʊ','den':'den','moss':'mɒs',
  'mouse':'maʊs','fought':'fɔːt','taught':'tɔːt','sought':'sɔːt','boat':'bəʊt',
  // P / B
  'point':'pɔɪnt','points':'pɔɪnts','people':'ˈpiːpl','plan':'plæn','plans':'plænz','plane':'pleɪn','pixel':'ˈpɪksl',
  'photo':'ˈfəʊtəʊ','pair':'peə','pin':'pɪn','pack':'pæk','pole':'pəʊl','map':'mæp','capture':'ˈkæptʃə',
  'happily':'ˈhæpɪli','simple':'ˈsɪmpl','sample':'ˈsɑːmpl','example':'ɪɡˈzɑːmpl','up':'ʌp','top':'tɒp',
  'bear':'beə','bin':'bɪn','back':'bæk','bowl':'bəʊl','base':'beɪs','building':'ˈbɪldɪŋ','bim':'bɪm',
  // V / F / W
  'view':'vjuː','vector':'ˈvektə','value':'ˈvæljuː','vertical':'ˈvɜːtɪkl','volume':'ˈvɒljuːm','vision':'ˈvɪʒn',
  'visit':'ˈvɪzɪt','van':'væn','vest':'vest','vine':'vaɪn','vet':'vet','vary':'ˈveəri','survey':'ˈsɜːveɪ','surveyor':'səˈveɪə',
  'have':'hæv','five':'faɪv','give':'ɡɪv','move':'muːv','over':'ˈəʊvə','level':'ˈlevl','solve':'sɒlv','evaluate':'ɪˈvæljueɪt',
  'fan':'fæn','fine':'faɪn','fast':'fɑːst','west':'west','wine':'waɪn','wet':'wet','ferry':'ˈferi',
  // KIT / FLEECE
  'ship':'ʃɪp','sheep':'ʃiːp','fit':'fɪt','feet':'fiːt','live':'lɪv','leave':'liːv','fill':'fɪl','feel':'fiːl',
  'it':'ɪt','eat':'iːt','bit':'bɪt','beat':'biːt','still':'stɪl','steel':'stiːl','field':'fiːld','big':'bɪɡ',
  'weeks':'wiːks','team':'tiːm','screen':'skriːn','speed':'spiːd','meter':'ˈmiːtə','digital':'ˈdɪdʒɪtl','city':'ˈsɪti',
  // TRAP / STRUT
  'cat':'kæt','cut':'kʌt','bag':'bæɡ','bug':'bʌɡ','match':'mætʃ','much':'mʌtʃ','ran':'ræn','hat':'hæt','hut':'hʌt',
  'data':'ˈdeɪtə','scan':'skæn','scanning':'ˈskænɪŋ','fact':'fækt','analysis':'əˈnæləsɪs','matrix':'ˈmeɪtrɪks',
  'study':'ˈstʌdi','number':'ˈnʌmbə','cover':'ˈkʌvə','public':'ˈpʌblɪk','country':'ˈkʌntri','money':'ˈmʌni','love':'lʌv',
  // BATH / PALM
  'grass':'ɡrɑːs','last':'lɑːst','class':'klɑːs','ask':'ɑːsk','answer':'ˈɑːnsə','plant':'plɑːnt','afternoon':'ˌɑːftəˈnuːn',
  'calm':'kɑːm','half':'hɑːf','glass':'ɡlɑːs','graph':'ɡrɑːf','castle':'ˈkɑːsl',
  // LOT / THOUGHT
  'lot':'lɒt','got':'ɡɒt','model':'ˈmɒdl','solid':'ˈsɒlɪd','contour':'ˈkɒntʊə','not':'nɒt','office':'ˈɒfɪs','job':'dʒɒb',
  'cost':'kɒst','long':'lɒŋ','often':'ˈɒfn','want':'wɒnt','what':'wɒt','quality':'ˈkwɒləti','geometry':'dʒiˈɒmətri',
  'technology':'tekˈnɒlədʒi','law':'lɔː','call':'kɔːl','small':'smɔːl','talk':'tɔːk','walk':'wɔːk','all':'ɔːl',
  'cord':'kɔːd','port':'pɔːt','short':'ʃɔːt','caught':'kɔːt','cot':'kɒt','shot':'ʃɒt','pot':'pɒt',
  // NURSE
  'bird':'bɜːd','her':'hɜː','girl':'ɡɜːl','turned':'tɜːnd','research':'rɪˈsɜːtʃ','person':'ˈpɜːsn','service':'ˈsɜːvɪs',
  'early':'ˈɜːli','circle':'ˈsɜːkl','burn':'bɜːn','bun':'bʌn','ward':'wɔːd','walked':'wɔːkt','worked':'wɜːkt',
  // GOAT / FACE
  'go':'ɡəʊ','no':'nəʊ','know':'nəʊ','phone':'fəʊn','show':'ʃəʊ','zone':'zəʊn','slope':'sləʊp','total':'ˈtəʊtl',
  'global':'ˈɡləʊbl','remote':'rɪˈməʊt','home':'həʊm','ago':'əˈɡəʊ','open':'ˈəʊpən','own':'əʊn',
  'scale':'skeɪl','make':'meɪk','same':'seɪm','space':'speɪs','station':'ˈsteɪʃn','straight':'streɪt','great':'ɡreɪt',
  'place':'pleɪs','later':'ˈleɪtə','pay':'peɪ','say':'seɪ','way':'weɪ',
  // schwa / reduced
  'about':'əˈbaʊt','along':'əˈlɒŋ','again':'əˈɡen','measure':'ˈmeʒə','measured':'ˈmeʒəd','second':'ˈsekənd','system':'ˈsɪstəm',
  'banana':'bəˈnɑːnə','support':'səˈpɔːt','today':'təˈdeɪ','police':'pəˈliːs','component':'kəmˈpəʊnənt',
  'information':'ˌɪnfəˈmeɪʃn','particular':'pəˈtɪkjələ','professor':'prəˈfesə','presentation':'ˌpreznˈteɪʃn',
  // clusters
  'street':'striːt','strength':'streŋθ','spring':'sprɪŋ','scripts':'skrɪpts','splits':'splɪts','texts':'teksts',
  'sixths':'sɪksθs','asked':'ɑːskt','tasks':'tɑːsks','crossed':'krɒst','spatial':'ˈspeɪʃl','school':'skuːl',
  'stations':'ˈsteɪʃnz','scanned':'skænd','strongly':'ˈstrɒŋli',
  // field words for stress
  'geomatics':'ˌdʒiːəʊˈmætɪks','photograph':'ˈfəʊtəɡrɑːf','photography':'fəˈtɒɡrəfi','photographic':'ˌfəʊtəˈɡræfɪk',
  'photogrammetry':'ˌfəʊtəʊˈɡræmətri','algorithm':'ˈælɡərɪðəm','accuracy':'ˈækjərəsi','development':'dɪˈveləpmənt',
  'develop':'dɪˈveləp','infrastructure':'ˈɪnfrəstrʌktʃə','technological':'ˌteknəˈlɒdʒɪkl','coordinate':'kəʊˈɔːdɪnət',
  'lidar':'ˈlaɪdɑː','intelligence':'ɪnˈtelɪdʒəns','artificial':'ˌɑːtɪˈfɪʃl','economy':'ɪˈkɒnəmi','economic':'ˌiːkəˈnɒmɪk',
  'precision':'prɪˈsɪʒn','calibration':'ˌkæləˈbreɪʃn','interpolation':'ɪnˌtɜːpəˈleɪʃn','classification':'ˌklæsɪfɪˈkeɪʃn',
  'cloud':'klaʊd','twin':'twɪn','dimensional':'daɪˈmenʃənl','heritage':'ˈherɪtɪdʒ','satellite':'ˈsætəlaɪt',
};

// Skills the coach can train. measured: how honestly the app can judge it.
//  'sound'    = Azure scores the target sound inside known words
//  'partial'  = Azure scores related sounds; part of the skill needs your own ear
//  'estimate' = the app estimates from timing or pitch
//  'self'     = not measurable here; you compare your recording with the model
export const SKILLS = [
  {
    id:'r', name:'British R at the start of syllables', short:'R sound', target:['r'], measured:'sound',
    how:'Curl the tip of your tongue up towards the ridge behind your top teeth, but do not touch it. The sides of your tongue touch your upper back teeth. Round your lips slightly, as if starting to say "oo". Keep your jaw relaxed and half open. The sound is smooth and continuous: you can hold "rrrr" like a hum. Then glide straight into the vowel.',
    watch:'Two common substitutes to check for, not assume: a quick tap of the tongue on the ridge (a flapped R, as in Arabic), or a sound made at the back of the throat (as in French). If you can hear any touch or friction, your tongue is too close.',
    words:['right','red','run','road','river','rain','range','three','green','grid','bridge','project','problem','very','sorry','around','direction','error','correct','terrain'],
    pairs:[['light','right'],['lead','read'],['fly','fry'],['glass','grass'],['collect','correct']],
    phrases:['a red road','three green trees','the right direction','a very rough terrain','correct the error'],
    sentences:['Rachel ran the river survey every morning.','Three surveyors arrived around four.','The raster results were really precise.','We corrected the grid reference on the bridge.'],
    prompts:['Describe the route from your home to your university or office, street by street.','What are the three biggest problems in your current project, and how are you solving them?']
  },
  {
    id:'nonrhotic', name:'No R after vowels (non-rhotic British)', short:'Silent R', target:['ɑː','ɔː','ɜː','ə','eə','ɪə'], measured:'partial',
    how:'In modern British English, R after a vowel is not pronounced unless the next sound is a vowel. "Car" is /kɑː/, "work" is /wɜːk/, "water" is /ˈwɔːtə/. Do not lift or curl your tongue at the end. Instead, hold the vowel a little longer and keep your tongue low and relaxed.',
    watch:'The app scores the vowel. An added R usually lowers that score, but it cannot always tell. Listen to your recording: if you hear the tongue curl at the end of "car" or "work", that is the American or Arabic-style R.',
    words:['car','far','hard','start','four','more','north','floor','work','first','third','world','learn','earth','water','better','scanner','laser','sensor','computer','near','where','square'],
    pairs:[['caught','court'],['bun','burn'],['ward','word'],['walked','worked']],
    phrases:['a hard start','the fourth floor','four thousand metres','the first world survey','a better sensor'],
    sentences:['Our partners started work early in the morning.','The laser scanner is on the fourth floor.','Turn north after the third corner.','Her research covers the earth\'s surface.'],
    prompts:['Tell me about the hardest work you have done this year.','Describe your perfect weekend.']
  },
  {
    id:'linking', name:'Linking R and linking words', short:'Linking', target:null, measured:'self',
    how:'When a word ends in a silent R and the next word starts with a vowel, the R comes back to join them: "far away" sounds like "fa-raway", "four inches" like "fou-rinches". Also join a final consonant to the next vowel: "point of" sounds like "poin-tof". Do not stop or put a tiny catch in the throat between words.',
    watch:'This is not measured. Record yourself, then compare with the model at natural speed. Listen for gaps or glottal catches between the words.',
    words:[],
    pairs:[],
    phrases:['far away','four inches','more often','after all','her own model','the data are accurate','a pair of eyes','point of interest','set it up','turn it off'],
    sentences:['Where is the other area of interest?','There are four of us here at the moment.','Measure it again after an hour.'],
    prompts:['Explain how you would set up a scanner in an old building.']
  },
  {
    id:'th_voiceless', name:'TH as in "think" /θ/', short:'TH /θ/', target:['θ'], measured:'sound',
    how:'Put the tip of your tongue lightly against the back of your top front teeth, or just between your teeth. Keep it relaxed, not pressed. Blow air out through the small gap: it is a soft hiss with no voice. Your jaw is almost closed and your lips are relaxed.',
    watch:'Check whether it turns into /t/ ("tink"), which happens when the tongue presses and stops the air, or /s/ ("sink"), which happens when the tongue stays behind the teeth.',
    words:['think','three','thing','thank','thousand','method','both','mouth','month','path','depth','length','width','north','earth','thermal','threshold'],
    pairs:[['tin','thin'],['sink','think'],['tank','thank'],['mouse','mouth'],['fought','thought']],
    phrases:['three thousand','both methods','the depth and width','north of the earth','think it through'],
    sentences:['I think the third method is the most thorough.','The length and depth were both thirty metres.','Thank you for this thoughtful theory.'],
    prompts:['Describe the method you used in your last project, step by step.']
  },
  {
    id:'th_voiced', name:'TH as in "this" /ð/', short:'TH /ð/', target:['ð'], measured:'sound',
    how:'Same tongue position as the TH in "think": tongue tip lightly touching the back of the top front teeth. This time switch your voice on, so you feel a buzz in your throat and on your tongue. Keep the air flowing; do not stop it.',
    watch:'Check whether it becomes /d/ ("dis") from a tongue that stops the air, or /z/ ("zis") from a tongue that stays behind the teeth.',
    words:['this','that','these','those','there','then','they','other','another','weather','whether','father','mother','brother','together','smooth','further','although'],
    pairs:[['dare','there'],['day','they'],['den','then'],['dough','though'],['zen','then']],
    phrases:['this and that','the other one','further than that','together with them','whether the weather changes'],
    sentences:['They said the weather would be smoother than that.','Either this one or the other one.','Although they were together, neither of them was there.'],
    prompts:['Compare two tools or programs you use. What is the difference between them?']
  },
  {
    id:'p', name:'P sound /p/', short:'P sound', target:['p'], measured:'sound',
    how:'Close your lips completely, build up air pressure, then release it with a small puff of air and no voice. At the start of a stressed syllable the puff is strong: hold a paper in front of your mouth and it should move for "pin" but hardly for "bin".',
    watch:'Check whether P sounds like B. That happens if your voice switches on too early or there is no puff of air.',
    words:['point','people','plan','plane','pixel','photo','pair','pin','pack','pole','map','capture','simple','sample','example','up','top','project','process','paper'],
    pairs:[['bear','pair'],['bin','pin'],['back','pack'],['bowl','pole']],
    phrases:['a simple plan','point cloud capture','pixel by pixel','the top of the map','people in the project'],
    sentences:['Please put the photos on the project map.','People prefer a simple, practical plan.','The plane captured a point cloud of the park.'],
    prompts:['Explain how a drone captures photos for a map.']
  },
  {
    id:'v', name:'V sound /v/', short:'V sound', target:['v'], measured:'sound',
    how:'Rest your upper front teeth lightly on the inside of your lower lip. Push air through and switch your voice on so you feel a buzz on your lip. Do not round your lips: that turns it into W.',
    watch:'Check whether V becomes F (no voice) or W (lips round, teeth not touching).',
    words:['very','view','vector','value','vertical','volume','vision','visit','survey','over','level','solve','five','give','move','have','evaluate','river'],
    pairs:[['fan','van'],['fine','vine'],['west','vest'],['wet','vet'],['ferry','very']],
    phrases:['a vertical view','five values','the river level','very valuable','solve it over and over'],
    sentences:['We evaluated five vector values.','The view over the river was very clear.','Vertical survey levels vary every visit.'],
    prompts:['What would you improve in your university or company if you could?']
  },
  {
    id:'kit_fleece', name:'Short /ɪ/ and long /iː/ (ship / sheep)', short:'ɪ vs iː', target:['ɪ','iː'], measured:'sound',
    how:'/iː/ (sheep) is long, with lips spread as in a smile and the tongue high and tense at the front. /ɪ/ (ship) is short and relaxed: lower your tongue a little, relax your lips, and make it quick.',
    watch:'Check whether the two sound the same, which makes "live" and "leave" identical.',
    words:['ship','sheep','fit','feet','live','leave','fill','feel','still','steel','field','big','weeks','team','screen','speed','digital','city','building','pixel'],
    pairs:[['ship','sheep'],['fit','feet'],['live','leave'],['fill','feel'],['bit','beat']],
    phrases:['a big field','three weeks','the city building','still and steel','feel it fill'],
    sentences:['We need to finish the digital city model this week.','Please leave the steel beam still.','The team will meet in the field.'],
    prompts:['Describe the city where you live.']
  },
  {
    id:'trap_strut', name:'/æ/ as in "cat" and /ʌ/ as in "cut"', short:'æ vs ʌ', target:['æ','ʌ'], measured:'sound',
    how:'/æ/ in modern British English is very open: drop your jaw wide and keep your tongue low and forward. /ʌ/ is in the middle of the mouth: jaw half open, tongue relaxed and central, lips neutral. It is short.',
    watch:'Check whether "cat" and "cut" merge, or whether /æ/ becomes /e/ ("bed" for "bad").',
    words:['cat','cut','bag','bug','match','much','hat','hut','scan','scanning','fact','analysis','study','number','cover','public','country','money','up','structure'],
    pairs:[['cat','cut'],['bag','bug'],['match','much'],['hat','hut'],['ran','run']],
    phrases:['scan the number','much data','a public study','cut the cat out','the country map'],
    sentences:['The scanner can capture a huge number of points.','Our analysis covers much of the country.','Run the scan again after lunch.'],
    prompts:['What do you usually do on a Sunday?']
  },
  {
    id:'bath', name:'Long /ɑː/ (British "bath", "last", "after")', short:'ɑː (bath)', target:['ɑː'], measured:'sound',
    how:'Open your jaw wide, keep your tongue low and pulled back, and keep your lips relaxed, not rounded. Make it long. In British English, many words with A before s, f, th or n use this vowel: "last", "after", "path", "example", "answer", "sample".',
    watch:'Check whether you use the short "cat" vowel in these words. That is the American pattern, and it is the main thing your British target changes here.',
    words:['grass','last','class','ask','answer','after','plant','afternoon','calm','half','glass','graph','path','sample','example','car','start','father','fast','partners'],
    pairs:[['cat','cart'],['hat','heart'],['pack','park'],['match','march']],
    phrases:['after class','half past','the last example','ask the answer','a fast graph'],
    sentences:['I\'ll ask after class this afternoon.','The last sample was half as large.','Answer the question in a calm voice.'],
    prompts:['Describe your plans for the next year.']
  },
  {
    id:'lot_thought', name:'/ɒ/ as in "lot" and /ɔː/ as in "thought"', short:'ɒ vs ɔː', target:['ɒ','ɔː'], measured:'sound',
    how:'/ɒ/ is short: jaw open, tongue low and back, lips slightly rounded. /ɔː/ is long: jaw less open, tongue a little higher, lips clearly rounded and pushed slightly forward.',
    watch:'Check whether "cot" and "caught" sound the same, or whether "model" uses an American-style "ah".',
    words:['lot','got','model','solid','not','office','job','cost','long','often','quality','geometry','technology','law','call','small','talk','walk','all','north','four','thought'],
    pairs:[['cot','caught'],['shot','short'],['pot','port'],['not','north']],
    phrases:['a long walk','the solid model','often talk','all the cost','not small'],
    sentences:['We often talk about the cost of a solid model.','The office is on the fourth floor.','I thought the quality was not bad at all.'],
    prompts:['Tell me about a job or task you did not enjoy.']
  },
  {
    id:'nurse', name:'/ɜː/ as in "work" and "first"', short:'ɜː (work)', target:['ɜː'], measured:'sound',
    how:'Put your tongue in the middle of your mouth, relaxed, with the jaw half open. Lips are neutral or very slightly spread. Hold it long, with no R at the end.',
    watch:'Check whether this vowel comes out as "or" ("ward" for "word") or "ah", or with an R curl.',
    words:['work','first','third','world','learn','earth','word','turn','term','surface','version','thirty','bird','her','girl','research','person','service','early','circle','survey'],
    pairs:[['ward','word'],['walked','worked'],['bun','burn'],['short','shirt']],
    phrases:['the first word','early research','thirty surveys','the earth\'s surface','her third term'],
    sentences:['The first person learned the work early.','Our research covers thirty surfaces.','Turn the circle thirty degrees.'],
    prompts:['What is the first thing you do when you start work in the morning?']
  },
  {
    id:'goat_face', name:'Diphthongs /əʊ/ (go) and /eɪ/ (day)', short:'əʊ, eɪ', target:['əʊ','eɪ'], measured:'sound',
    how:'These vowels move. For /əʊ/, start in the centre of the mouth (as in "about") and glide your lips into a light round shape. For /eɪ/, start at "e" as in "bed" and glide up towards "i". Do not hold them flat as one pure vowel.',
    watch:'Check whether "go" becomes a flat "goo" or "gaw", or "data" uses a flat "e".',
    words:['go','no','know','phone','show','zone','slope','total','global','remote','home','open','own','data','scale','make','same','space','station','straight','great','laser','plane','survey'],
    pairs:[['bought','boat'],['pen','pain'],['wet','wait'],['let','late']],
    phrases:['go home','total station','the same scale','a remote zone','make a great map'],
    sentences:['The total station is on the slope.','Show me the global data later.','The laser scans the same space in a day.'],
    prompts:['Describe the most beautiful place you have visited.']
  },
  {
    id:'schwa', name:'The schwa /ə/ in unstressed syllables', short:'Schwa', target:['ə'], measured:'sound',
    how:'The schwa is the most common sound in English. It is short, quiet and completely relaxed: tongue in the middle, jaw slightly open, lips neutral. Use it in unstressed syllables: aBOUT /əˈbaʊt/, DAta /ˈdeɪtə/, SENsor /ˈsensə/, proFESsor /prəˈfesə/.',
    watch:'Check whether you pronounce every vowel fully as written, for example "pro-fes-sor" with a full "o". That makes speech sound careful and less natural.',
    words:['about','along','again','ago','measure','second','system','support','today','component','information','particular','professor','presentation','sensor','data','accurate','computer','analysis'],
    pairs:[],
    phrases:['about a second','the data system','support the professor','a particular component','today and tomorrow'],
    sentences:['The professor gave a presentation about the system today.','Measure it again in a second.','The data were accurate to a centimetre.'],
    prompts:['Give a short presentation about your favourite tool or software.']
  },
  {
    id:'weak', name:'Weak forms (to, of, and, for, can, the)', short:'Weak forms', target:['ə'], measured:'estimate',
    how:'Small grammar words are normally reduced: "to" is /tə/, "of" is /əv/, "and" is /ən/, "for" is /fə/, "can" is /kən/. Say them quickly and quietly, and stress the important words around them. "A cup of tea" sounds like "a CUP-ə TEA".',
    watch:'The app estimates this from how long you hold the small words compared with the important ones. It is an estimate, not a sound score.',
    words:[],
    pairs:[],
    phrases:['a cup of tea','fish and chips','one of the best','go to the office','I can do it','for a moment','some of them'],
    sentences:['I want to go to the site for a couple of hours.','Some of the data can be used for the model.','A lot of people were waiting for the results.'],
    prompts:['Explain what you did yesterday from morning to evening.']
  },
  {
    id:'stress', name:'Word stress in technical words', short:'Word stress', target:null, measured:'self',
    how:'The stressed syllable is longer, louder and higher. Other syllables shrink, often to a schwa. Stress can move inside word families: PHOtograph, phoTOgraphy, photoGRAPHic. Wrong stress causes more misunderstanding than an imperfect vowel.',
    watch:'Not measured: British English stress is not scored by the engine. Listen to the model, record yourself, and compare.',
    words:['geomatics','photograph','photography','photographic','photogrammetry','algorithm','accuracy','accurate','development','infrastructure','technology','technological','geometry','coordinate','analysis','intelligence','artificial','economy','economic','calibration','interpolation','classification','satellite'],
    pairs:[['photograph','photography'],['economy','economic'],['technology','technological']],
    phrases:['a geomatics engineer','photogrammetry and lidar','artificial intelligence','infrastructure development'],
    sentences:['Photogrammetry and lidar improve the accuracy of the geometry.','Artificial intelligence speeds up point cloud classification.'],
    prompts:['Explain what geomatics is to someone who has never heard of it.']
  },
  {
    id:'clusters', name:'Consonant clusters (str-, sp-, -sts)', short:'Clusters', target:null, measured:'sound',
    how:'Start the cluster directly, with no vowel before or inside it: "street", not "es-treet" or "se-treet". Prepare the S, then move straight through the other consonants. At word ends, say every consonant lightly: "texts" /teksts/.',
    watch:'Check whether you add a small vowel before or between consonants. The app scores the whole word here.',
    words:['street','strength','spring','structure','scripts','splits','texts','asked','tasks','station','stations','spatial','school','scanned','strongly','scanning','precise'],
    pairs:[],
    phrases:['street structures','spatial scripts','the station tasks','she asked strongly'],
    sentences:['The structure of the street was scanned in spring.','She asked about the spatial scripts and tasks.'],
    prompts:['Describe how you would scan a street in a busy city.']
  },
  {
    id:'intonation', name:'Intonation and rhythm', short:'Intonation', target:null, measured:'estimate',
    how:'British English uses pitch to guide the listener. Fall at the end of statements and WH-questions. Rise for yes/no questions and to show you have not finished ("First, we scanned the site, ↗ then we processed the data ↘"). Use a wider pitch range on the key word of each phrase.',
    watch:'The app estimates how much your pitch moves. It cannot judge whether a rise or fall is in the right place, so compare with the model.',
    words:[],
    pairs:[],
    phrases:['Did you scan it?','Where did you scan it?','First the scan, then the model.','It was accurate, wasn\'t it?'],
    sentences:['We scanned the site, cleaned the point cloud, and built the model.','Is the model finished, or do we need another scan?'],
    prompts:['Tell me a short story about something unexpected that happened to you.']
  }
];

export const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));

export const ASSESSMENT = {
  freePrompt: 'Tell me about yourself: where you are from, what you study or work on, and why you want to improve your accent. Speak naturally for about a minute. Do not read.',
  passage: 'Three weeks ago, our survey team arrived at a remote building near the river. Before we started, Ruth checked the weather, and I thought it would rain. We set up the laser scanner on a tripod, measured thirty reference points and compared them with the original drawings. Surprisingly, the old plans were rather accurate. Later that afternoon, the data were processed into a three dimensional model, which our partners can now view as a digital twin. Honestly, it was hard work, but I would happily do it again.'
};

export const CONVERSATION = [
  'What first made you interested in geomatics?',
  'If you could scan any building in the world, which one would you choose, and why?',
  'What do you think surveying will look like in ten years?',
  'Tell me about a mistake you made on a project and what you learned from it.',
  'Do you prefer working in the field or in the office? Why?',
  'How would you explain a digital twin to your grandparents?',
  'What is the most useful thing you learned this year?',
  'Describe a typical day in your life at the moment.',
  'What are the advantages and disadvantages of using drones for mapping?',
  'Should artificial intelligence replace human surveyors? Give your opinion.'
];

export const TOPICS = [
  { title:'How terrestrial laser scanning creates a point cloud', kind:'Conference talk, 3 minutes',
    points:['Time of flight and phase shift in one sentence each','Setting up scan stations and targets','Registering scans into one point cloud','Typical accuracy and what limits it'],
    terms:['lidar','point cloud','registration','accuracy','tripod','reflectivity'],
    questions:['How do you deal with moving objects during a scan?','When would you choose photogrammetry instead?'] },
  { title:'Digital twins for infrastructure maintenance', kind:'Industry presentation, 4 minutes',
    points:['What makes a twin more than a 3D model','Live data: sensors and updates','One example: a bridge or a tunnel','Costs, benefits and risks'],
    terms:['digital twin','infrastructure','sensor','asset management','real time'],
    questions:['How often should a digital twin be updated?','Who owns the data in a digital twin?'] },
  { title:'BIM: from a 3D model to an information model', kind:'Seminar, 3 minutes',
    points:['The I in BIM','Levels of detail and information','Collaboration between disciplines','Where surveyors fit in'],
    terms:['BIM','level of detail','interoperability','IFC','clash detection'],
    questions:['What is the biggest barrier to BIM adoption?','How does scan-to-BIM work in practice?'] },
  { title:'Total station or GNSS: choosing the right tool', kind:'Class presentation, 3 minutes',
    points:['How each one measures position','Accuracy in open and urban areas','Speed and cost on site','A rule of thumb for choosing'],
    terms:['total station','GNSS','RTK','multipath','line of sight'],
    questions:['What happens to GNSS under trees?','Can you combine both on one site?'] },
  { title:'Artificial intelligence for point cloud classification', kind:'Thesis-style talk, 4 minutes',
    points:['Why manual classification does not scale','How a neural network learns classes','Training data and its problems','Results and remaining errors'],
    terms:['artificial intelligence','classification','neural network','training data','precision','recall'],
    questions:['How do you measure whether the AI is good enough?','What happens with classes it has never seen?'] },
  { title:'Drone photogrammetry for mapping', kind:'Elevator pitch, 1 minute',
    points:['From overlapping photos to a 3D surface','Ground control points','Outputs: orthophoto and elevation model'],
    terms:['photogrammetry','orthophoto','ground control point','overlap','elevation model'],
    questions:['How much overlap do you need?','What affects the accuracy most?'] },
  { title:'Accuracy versus precision in surveying', kind:'Teaching explanation, 2 minutes',
    points:['A simple definition of each','The target analogy','Systematic and random errors','How surveyors check both'],
    terms:['accuracy','precision','systematic error','random error','calibration'],
    questions:['Can a measurement be precise but not accurate?','How do you detect a systematic error?'] },
  { title:'Scan to BIM for heritage buildings', kind:'Conference talk, 4 minutes',
    points:['Why heritage buildings are difficult','Capturing irregular geometry','Modelling decisions and simplification','Using the model for conservation'],
    terms:['heritage','geometry','scan to BIM','conservation','level of detail'],
    questions:['How much detail is too much?','Who uses the final model?'] },
  { title:'Coordinate reference systems explained', kind:'Class presentation, 3 minutes',
    points:['Why the earth needs a model','Geographic versus projected coordinates','Datums and transformations','A common mistake and how to avoid it'],
    terms:['coordinate','datum','projection','ellipsoid','transformation'],
    questions:['Why do two maps of the same place not line up?','Which system would you use in Egypt?'] },
  { title:'Smart cities and geospatial data', kind:'Panel answer, 2 minutes',
    points:['What makes a city smart','The role of location data','Privacy concerns','One project you admire'],
    terms:['geospatial','smart city','open data','privacy','sensor network'],
    questions:['Is more data always better for a city?','Who should control city data?'] },
  { title:'Your own research or project pitch', kind:'Thesis defence opening, 2 minutes',
    points:['The problem you are solving','Your method in one sentence','Your main result','Why it matters'],
    terms:['methodology','results','contribution','limitations'],
    questions:['What would you do differently?','What are the limitations of your method?'] }
];

export const FILLERS = ['um','uh','erm','er','ah','like','you know','i mean','basically','actually','sort of','kind of','so yeah','literally','right'];

export const FUNCTION_WORDS = new Set(['the','a','an','of','to','and','for','at','can','from','was','were','are','some','has','have','them','than','as','that','but','or','in','on','is','be','been','by','his','her','your','our','would','could','should','will','just','do','does']);
