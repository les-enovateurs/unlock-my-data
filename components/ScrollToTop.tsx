"use client";

import React, {useEffect, useState} from "react";
import IconFleche from "@/public/icons/arrow-up-solid.svg";
import Image from "next/image";

export default function ScrollToTop() {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        /* Two screens down, not 100 px: the button floats over content (checkboxes
           in the deletion list, line ends), so it only shows once it saves a long scroll. */
        const handleScroll = () => setIsVisible(window.scrollY > window.innerHeight * 2);
        handleScroll();
        window.addEventListener("scroll", handleScroll, {passive: true});
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    if (!isVisible) return null;

    return (
        <button
            onClick={() => window.scrollTo({top: 0, behavior: "smooth"})}
            className="no-print flex bg-primary justify-center items-center cursor-pointer rounded-md size-9 sm:size-10 opacity-80 hover:opacity-100 fixed z-40 bottom-3 right-3 sm:bottom-5 sm:right-6 hover:scale-125 hover:duration-1000"
        >
            <Image
                src={IconFleche}
                className="size-6 sm:size-8 rounded-md"
                alt="flèche vers le haut"
            />
        </button>
    );
}
