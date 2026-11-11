import {init,use} from 'echarts/core'
import {BarChart,LineChart,ScatterChart,HeatmapChart,ThemeRiverChart,CustomChart} from 'echarts/charts'
import {GridComponent,SingleAxisComponent,TooltipComponent,LegendComponent,DataZoomComponent,VisualMapComponent,TitleComponent,MarkLineComponent,MarkAreaComponent,GraphicComponent} from 'echarts/components'
import {SVGRenderer} from 'echarts/renderers'

// 所有分析共用SVG渲染器，只注册实际使用的图形与组件。
use([BarChart,LineChart,ScatterChart,HeatmapChart,ThemeRiverChart,CustomChart,
 GridComponent,SingleAxisComponent,TooltipComponent,LegendComponent,DataZoomComponent,
 VisualMapComponent,TitleComponent,MarkLineComponent,MarkAreaComponent,GraphicComponent,SVGRenderer])
export {init}
export type {EChartsType as ECharts} from 'echarts/core'
