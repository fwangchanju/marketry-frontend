import { createContext, useContext } from 'react'

// 달력의 휴장일 글자색(등락률 +5% 색). 화면이 고른 색 단계에 따라 달라 툴바의 세션 묶음이 넘겨준다.
export const HolidayColorContext = createContext<string | undefined>(undefined)
export const useHolidayColor = () => useContext(HolidayColorContext)
