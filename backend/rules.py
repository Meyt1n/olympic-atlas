"""显式研究分组，非 IOC 官方大项定义。保留原字段并附规则名称。"""
SPORT_NAMES = {
 'Swimming':'游泳','Diving':'跳水','Artistic Swimming':'花样游泳','Water Polo':'水球',
 'Athletics':'田径','Cycling':'自行车','Gymnastics':'体操','Canoeing':'皮划艇',
 'Basketball':'篮球','Volleyball':'排球','Beach Volleyball':'沙滩排球','Football':'足球',
 'Hockey':'曲棍球','Handball':'手球','Rowing':'赛艇','Equestrian':'马术',
 'Sailing':'帆船','Fencing':'击剑','Shooting':'射击','Archery':'射箭','Judo':'柔道',
 'Wrestling':'摔跤','Boxing':'拳击','Weightlifting':'举重','Taekwondo':'跆拳道',
 'Table Tennis':'乒乓球','Badminton':'羽毛球','Tennis':'网球','Golf':'高尔夫',
 'Triathlon':'铁人三项','Modern Pentathlon':'现代五项','Rugby':'橄榄球',
 'Baseball/Softball':'棒垒球','Skateboarding':'滑板','Sport Climbing':'运动攀岩',
 'Surfing':'冲浪','Breaking':'霹雳舞','Karate':'空手道','Art Competitions':'艺术竞赛',
 'Tug-Of-War':'拔河','Polo':'马球','Cricket':'板球','Lacrosse':'棍网球',
 'Croquet':'槌球','Figure Skating':'花样滑冰','Ice Hockey':'冰球','Aeronautics':'航空',
 'Alpinism':'登山','Basque Pelota':'巴斯克回力球','Jeu De Paume':'掌球',
 'Motorboating':'摩托艇','Racquets':'壁球前身','Roque':'美式槌球'
}
COUNTRIES = {
 'USA':'美国','CHN':'中国','GBR':'英国','FRA':'法国','GER':'德国','JPN':'日本',
 'KOR':'韩国','AUS':'澳大利亚','NED':'荷兰','BRA':'巴西','KEN':'肯尼亚','JAM':'牙买加',
 'ITA':'意大利','CAN':'加拿大','NZL':'新西兰','IND':'印度','ESP':'西班牙','HUN':'匈牙利',
 'SWE':'瑞典','NOR':'挪威','DEN':'丹麦','SUI':'瑞士','POL':'波兰','CUB':'古巴',
 'URS':'苏联','GDR':'东德','FRG':'西德','EUN':'独联体联队','RUS':'俄罗斯',
 'ROC':'俄罗斯奥委会','AIN':'个人中立运动员','EOR':'难民代表团','ROT':'难民奥运代表团',
 'HKG':'中国香港','TPE':'中华台北','SGP':'新加坡','ALB':'阿尔巴尼亚','CPV':'佛得角',
 'DMA':'多米尼克','LCA':'圣卢西亚','RSA':'南非','ETH':'埃塞俄比亚','IRL':'爱尔兰',
 'UKR':'乌克兰','UZB':'乌兹别克斯坦','KAZ':'哈萨克斯坦','CZE':'捷克','BEL':'比利时',
 'ROU':'罗马尼亚','ARG':'阿根廷','GRE':'希腊','FIN':'芬兰','AUT':'奥地利',
 'NGR':'尼日利亚','VEN':'委内瑞拉','LAT':'拉脱维亚','PAR':'巴拉圭','URU':'乌拉圭',
 'ANG':'安哥拉','EST':'爱沙尼亚','GUI':'几内亚','MLI':'马里'
}
CORE = ['USA','CHN','GBR','FRA','GER','JPN','KOR','AUS']
FOCUS = CORE + ['NED','BRA','KEN','JAM','IND']
GENERIC = {'Men','Women','Men Team','Women Team','Mixed Team','Team','Relay Only Athlete'}
ALIASES = {'Equestrianism':'Equestrian','Synchronized Swimming':'Artistic Swimming',
 'Artistic Gymnastics':'Gymnastics','Rhythmic Gymnastics':'Gymnastics',
 'Trampolining':'Gymnastics','Trampoline Gymnastics':'Gymnastics',
 'Canoe Sprint':'Canoeing','Canoe Slalom':'Canoeing','3x3 Basketball':'Basketball',
 'Marathon Swimming':'Swimming','Baseball':'Baseball/Softball','Softball':'Baseball/Softball',
 'Rugby Sevens':'Rugby'}

def group_sport(value, event=''):
    if value == 'Cycling Road, Triathlon':
        return 'Cycling' if 'Time Trial' in event else 'Triathlon'
    parts = value.split(', ')
    groups = {('Cycling' if x.startswith('Cycling') else ALIASES.get(x, x)) for x in parts}
    return next(iter(groups)) if len(groups) == 1 else 'Unresolved'

def fine_sport(value, event=''):
    # 较细的合理替代分组，用于集中度敏感性检查。
    if ',' in value:
        if value == 'Cycling Road, Triathlon':
            return 'Cycling Road' if 'Time Trial' in event else 'Triathlon'
        if value == 'Marathon Swimming, Swimming':
            return 'Marathon Swimming' if '10km' in event else 'Swimming'
        if value.startswith('Cycling'):
            if 'Cross-country' in event: return 'Cycling Mountain Bike'
            if 'Road Race' in event or 'Time Trial' in event: return 'Cycling Road'
            return 'Cycling Track'
        return group_sport(value, event)
    return {'Equestrianism':'Equestrian','Synchronized Swimming':'Artistic Swimming',
            'Artistic Gymnastics':'Gymnastics','Trampolining':'Trampoline Gymnastics'}.get(value,value)

WB_OVERRIDES = {'GER':'DEU','NED':'NLD','SUI':'CHE','DEN':'DNK','GRE':'GRC','RSA':'ZAF',
 'POR':'PRT','CRO':'HRV','LAT':'LVA','SLO':'SVN','BUL':'BGR','ALG':'DZA','IRI':'IRN',
 'INA':'IDN','MAS':'MYS','PHI':'PHL','VIE':'VNM','BAH':'BHS','BER':'BMU','BIZ':'BLZ',
 'BRN':'BHR','BRU':'BRN','BUR':'BFA','CAM':'KHM','CAY':'CYM','CGO':'COG','CHA':'TCD','CHI':'CHL',
 'CRC':'CRI','ESA':'SLV','FIJ':'FJI','GAM':'GMB','GBS':'GNB','GEQ':'GNQ','GRN':'GRD',
 'GUA':'GTM','GUI':'GIN','HAI':'HTI','HON':'HND','ISV':'VIR','IVB':'VGB','LBA':'LBY',
 'LES':'LSO','MAD':'MDG','MAW':'MWI','MGL':'MNG','MON':'MCO','MRI':'MUS','MTN':'MRT',
 'MYA':'MMR','NCA':'NIC','NEP':'NPL','NIG':'NER','OMA':'OMN','PAR':'PRY','PLE':'PSE',
 'PUR':'PRI','SAM':'WSM','SEY':'SYC','SKN':'KNA','SRI':'LKA','SUD':'SDN','TAN':'TZA',
 'TGA':'TON','TOG':'TGO','VIN':'VCT','ZAM':'ZMB','ZIM':'ZWE','KOS':'XKX',
 'ANG':'AGO','ANT':'ATG','ARU':'ABW','ASA':'ASM','BAN':'BGD','BAR':'BRB','BHU':'BTN',
 'BOT':'BWA','KSA':'SAU','KUW':'KWT','NGR':'NGA','SOL':'SLB','UAE':'ARE','URU':'URY','VAN':'VUT'}
NO_ECONOMY = {'AIN','EOR','ROT','ROC','EUN','URS','GDR','FRG','TPE','IOA','IOP','ZZX'}
