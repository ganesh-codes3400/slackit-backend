import prisma from "../config/database.js";
export const getUserByUsernameService = async (username) => {
  return await prisma.user.findUnique({
    where: {
      userName: username,
    },
    select: {
      id: true,
      fullName: true,
      userName: true,
      email: true,
      mobileNumber: true,
      bio: true,
      birthday: true,
      country: true,
      state: true,
      city: true,
      profileImage: true,
      role: true,
      createdAt: true,
    },
  });
};


export const updateProfileService = async (userId, data) => {
  return await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      fullName: data.fullName,
      userName: data.userName,
      email: data.email,
      mobileNumber: data.mobileNumber,
      birthday: data.birthday
        ? new Date(data.birthday)
        : null,
      country: data.country,
      state: data.state,
      city: data.city,
      bio: data.bio,
    },
    select: {
      id: true,
      fullName: true,
      userName: true,
      email: true,
      mobileNumber: true,
      birthday: true,
      country: true,
      state: true,
      city: true,
      bio: true,
      profileImage: true,
      updatedAt: true,
    },
  });
};


export const updateProfileImageService = async (
  userId,
  imageUrl
) => {
  return await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      profileImage: imageUrl,
    },
    select: {
      id: true,
      profileImage: true,
    },
  });
};


export const removeProfileImageService = async (
  userId
) => {
  return await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      profileImage: null,
    },
    select: {
      id: true,
      profileImage: true,
    },
  });
};


export const deactivateUser = async (userId) => {

  const user = await prisma.user.findUnique({
    where: {
      id: userId
    }
  });

  if (!user) {
    throw new Error("User not found");
  }
  await prisma.refreshToken.deleteMany({
    where: {
      userId
    }
  });

  return prisma.user.update({

    where: {
      id: userId
    },

    data: {
      isActive: false,
      refreshToken: null
    }

  });

};

export const reactivateUser = async (identifier) => {

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: identifier },
        { userName: identifier },
        { mobileNumber: identifier }
      ]
    }
  });

  if (!user) {
    throw new Error("User not found");
  }

  if (user.adminBlocked) {
    const error = new Error("Your account has been blocked by an administrator.");
    error.statusCode = 403;
    error.code = "USER_BLOCKED";
    throw error;
  }
  if (user.isActive) {
    throw new Error("Account is already active");
  }


  await prisma.refreshToken.deleteMany({
    where: {
      userId: user.id
    }
  });

  return await prisma.user.update({
    where: {
      id: user.id
    },
    data: {
      isActive: true,
      refreshToken: null
    }
  });

};

export const permanentlyDeleteUser = async (userId) => {

  const user = await prisma.user.findUnique({
    where: {
      id: userId
    }
  });

  if (!user) {
    throw new Error("User not found");
  }
  return await prisma.user.delete({
    where: {
      id: userId
    }
  });

};

export const getProfilePrivacy = async (userId) => {

  const user = await prisma.user.findUnique({
    where: {
      id: userId
    },
    select: {
      privacyLevel: true
    }
  });

  if (!user) {
    throw new Error("User not found");
  }

  return user;
};

export const updateProfilePrivacy = async (
  userId,
  privacyLevel
) => {

  if (!["PUBLIC", "PRIVATE"].includes(privacyLevel)) {
    throw new Error("Invalid privacy level");
  }

  return await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      privacyLevel,
    },
    select: {
      id: true,
      privacyLevel: true,
    },
  });

};