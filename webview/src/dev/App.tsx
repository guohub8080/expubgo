import { RouterProvider } from "react-router";
import router from "./router";
import React from "react";
import { AppFrame } from "./AppFrame";

const App = () => {
    return (
        <AppFrame>
            <RouterProvider router={router} />
        </AppFrame>
    )
}

export default App
