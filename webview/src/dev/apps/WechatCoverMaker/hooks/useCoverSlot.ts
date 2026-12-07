/**
 * 封面制作里一格的状态：图、裁剪框、载入中 / 载入失败。
 * 换图从空起：裁剪框回到官方默认的居中裁法。载入有代号——连着换两张图时，先发后到的那张不认。
 */
import { useEffect, useRef, useState } from 'react'
import { coverCenterCrop, type CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'
import { loadSlotImage, releaseSlotImage, type I_SlotImage, type T_SlotSource } from '../slotImage'

const FILE_FAILURE = '这张图打不开，换一张试试'
const REMOTE_FAILURE = '这张微信图取不到，换个地址试试'

export function useCoverSlot(props: { aspect: number }) {
  const [image, setImage] = useState<I_SlotImage | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  /** 载入失败时的一句话；空串 = 没失败 */
  const [failure, setFailure] = useState('')
  const [crop, setCrop] = useState<CoverCropTuple | null>(null)
  const epochRef = useRef(0)
  /** 函数里要用的最新值走 ref */
  const imageRef = useRef(image)
  imageRef.current = image
  const aspectRef = useRef(props.aspect)
  aspectRef.current = props.aspect

  // 离开页面：回收临时地址；还没载完的那张回来时按作废处理（同样回收）
  useEffect(() => () => {
    epochRef.current += 1
    releaseSlotImage(imageRef.current)
  }, [])

  /** 放一张图进来（本地文件或微信图） */
  const load = (source: T_SlotSource) => {
    epochRef.current += 1
    const epoch = epochRef.current
    releaseSlotImage(imageRef.current)
    setImage(null)
    setCrop(null)
    setFailure('')
    setIsLoading(true)
    loadSlotImage({ source }).then((loaded) => {
      if (epochRef.current !== epoch) {
        releaseSlotImage(loaded)
        return
      }
      setImage(loaded)
      setCrop(coverCenterCrop(aspectRef.current, loaded.width / loaded.height))
      setIsLoading(false)
    }, () => {
      if (epochRef.current !== epoch) return
      setIsLoading(false)
      setFailure(source.kind === 'file' ? FILE_FAILURE : REMOTE_FAILURE)
    })
  }

  /** 把图撤掉 */
  const clear = () => {
    epochRef.current += 1
    releaseSlotImage(imageRef.current)
    setImage(null)
    setCrop(null)
    setFailure('')
    setIsLoading(false)
  }

  return { image, isLoading, failure, crop, load, clear, setCrop }
}

/** 一格的状态（下面按这个形状传给显示层） */
export type T_CoverSlot = ReturnType<typeof useCoverSlot>
