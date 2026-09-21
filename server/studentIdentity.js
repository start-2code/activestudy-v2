export const getStudentDisplayName = (user) => {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (fullName) {
    return fullName;
  }

  if (user.username) {
    return user.username;
  }

  const primaryEmail = user.emailAddresses?.find(
    (email) => email.id === user.primaryEmailAddressId,
  );
  return primaryEmail?.emailAddress || user.emailAddresses?.[0]?.emailAddress || 'Unknown student';
};