// import {ConfigProvider, theme} from "antd";
// import zhCN from "antd/locale/zh_CN";
import {RouterProvider} from "react-router";
import router from "./router";
import React from "react";
import { Toaster } from 'react-hot-toast';


const App = () => {
    return (<>
            <RouterProvider router={router}/>
            <Toaster position="top-center" />
    </>)
}

export default App